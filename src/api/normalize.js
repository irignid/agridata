import { canonicalName } from '../data/districts';

// Normalizers accept several common DOA/Cropix field spellings and Spring Boot
// response wrappers. Return null => unrecognised/empty payload.

const asRows = (json) => {
  if (Array.isArray(json)) return json;
  if (!json || typeof json !== 'object') return [];
  const inner =
    json.payloadDto ??
    json.payload ??
    json.data ??
    json.content ??
    json.results ??
    json.result ??
    json.items ??
    json.rows ??
    json.records;
  if (Array.isArray(inner)) return inner;
  if (inner && typeof inner === 'object') {
    const nested = inner.content ?? inner.list ?? inner.items ?? inner.results ?? inner.records ?? inner.rows;
    if (Array.isArray(nested)) return nested;
  }
  return [];
};

const num = (v) => {
  if (v == null || v === '' || typeof v === 'boolean') return NaN;
  if (typeof v === 'number') return v;
  const cleaned = String(v).replace(/,/g, '').trim();
  if (!cleaned) return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
};

const lower = (row) =>
  row && typeof row === 'object'
    ? Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]))
    : {};

const pick = (row, keys) => {
  for (const k of keys) if (row[k] != null && row[k] !== '') return row[k];
  return undefined;
};

const textOf = (v, keys = ['name', 'cropname', 'crop_name', 'seasonname', 'season_name', 'label', 'title']) => {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v).trim();
  if (typeof v === 'object') return textOf(pick(lower(v), keys), keys);
  return '';
};

export function normalizeDistricts(json) {
  const byDistrict = {};
  for (const raw of asRows(json)) {
    const r = lower(raw);
    const name = canonicalName(
      pick(r, ['district', 'district_name', 'districtname', 'dist_name', 'distname', 'district_en', 'name', 'adm2_en']),
    );
    if (!name) continue;
    let sown = num(
      pick(r, [
        'sown_extent',
        'sownextent',
        'sown_ha',
        'sownha',
        'extent_sown',
        'cultivated_extent',
        'cultivatedextent',
        'cultivation_extent',
        'cultivationextent',
        'cultivated_ha',
        'extent_ha',
        'extentha',
        'total_extent',
        'totalextent',
        'extent',
        'area_ha',
        'area',
      ]),
    );
    // Cropix `district-comparison-cultivation-per-year` returns mahaTotal + yalaTotal.
    const maha = num(pick(r, ['mahatotal', 'maha_total']));
    const yala = num(pick(r, ['yalatotal', 'yala_total']));
    if (!Number.isFinite(sown) && (Number.isFinite(maha) || Number.isFinite(yala))) {
      sown = (Number.isFinite(maha) ? maha : 0) + (Number.isFinite(yala) ? yala : 0);
    }
    if (!Number.isFinite(sown)) continue;
    const harvested = num(
      pick(r, ['harvested_extent', 'harvestedextent', 'harvest_extent', 'harvested_ha', 'harvestedha', 'extent_harvested']),
    );
    const yld = num(
      pick(r, ['yield', 'yield_kg_ha', 'yieldkgha', 'yield_kg_per_ha', 'average_yield', 'averageyield', 'avg_yield', 'avgyield', 'yield_per_ha']),
    );
    byDistrict[name] = {
      sownHa: sown,
      mahaHa: maha, // NaN when the endpoint has no season split
      yalaHa: yala,
      harvestedHa: harvested, // NaN unless the endpoint reports it: it is not assumed to equal the sown area
      yieldKgHa: yld, // NaN when the endpoint has no yield column
    };
  }
  return Object.keys(byDistrict).length > 0 ? { byDistrict } : null;
}

export function normalizeSeason(json) {
  if (!json) return null;

  // Handle Cropix `/geo-data/agriculture-seasons/all-seasons` (list of seasons,
  // which includes pre-seeded future seasons up to 2049/50).
  const rows = asRows(json);
  if (rows.length > 0) {
    const now = Date.now();
    const items = rows.map(lower);
    const parseTs = (v) => {
      const t = v ? Date.parse(v) : NaN;
      return Number.isFinite(t) ? t : NaN;
    };
    const active =
      items.find((r) => r.active === true || r.isactive === true || r.is_active === true || r.current === true || r.iscurrent === true) ||
      items.find((r) => {
        const s = parseTs(r.startdate ?? r.start_date);
        const e = parseTs(r.enddate ?? r.end_date);
        return Number.isFinite(s) && Number.isFinite(e) && s <= now && now <= e;
      }) ||
      [...items]
        .filter((r) => {
          const s = parseTs(r.startdate ?? r.start_date);
          return Number.isFinite(s) ? s <= now : true;
        })
        .sort((a, b) => {
          const sa = parseTs(a.startdate ?? a.start_date);
          const sb = parseTs(b.startdate ?? b.start_date);
          if (Number.isFinite(sa) && Number.isFinite(sb)) return sb - sa;
          const ya = num(pick(a, ['year', 'seasonyear', 'season_year', 'id']));
          const yb = num(pick(b, ['year', 'seasonyear', 'season_year', 'id']));
          if (Number.isFinite(ya) && Number.isFinite(yb)) return yb - ya;
          return 0;
        })[0] ||
      items[0];
    if (!active) return null;
    const seasonName = textOf(pick(active, ['season', 'season_name', 'seasonname', 'name', 'label', 'title']));
    const currentHa = num(
      pick(active, [
        'current',
        'current_extent',
        'currentextent',
        'currentha',
        'current_cultivation',
        'cultivated',
        'cultivated_extent',
        'cultivatedextent',
        'totalextent',
        'total_extent',
      ]),
    );
    const targetHa = num(
      pick(active, ['target', 'target_extent', 'targetextent', 'targetha', 'target_cultivation', 'totaltarget', 'total_target', 'indicativetarget']),
    );
    if (!seasonName && !Number.isFinite(currentHa) && !Number.isFinite(targetHa)) return null;
    return {
      currentHa: Number.isFinite(currentHa) ? currentHa : null,
      targetHa: Number.isFinite(targetHa) ? targetHa : null,
      season: seasonName || null,
    };
  }

  const obj =
    !Array.isArray(json) && typeof json === 'object'
      ? (json.payloadDto ?? json.payload ?? json.data ?? json.result ?? json)
      : null;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const r = lower(obj);
  const currentHa = num(
    pick(r, [
      'current',
      'current_extent',
      'currentextent',
      'currentha',
      'current_cultivation',
      'cultivated',
      'cultivated_extent',
      'cultivatedextent',
      'total_cultivated',
      'totalcultivated',
      'totalextent',
      'total_extent',
      'total_sown',
      'sown_extent',
      'achievement',
    ]),
  );
  const targetHa = num(
    pick(r, ['target', 'target_extent', 'targetextent', 'targetha', 'target_cultivation', 'total_target', 'totaltarget', 'indicativetarget']),
  );
  const seasonName = textOf(pick(r, ['season', 'season_name', 'seasonname', 'name']));
  if (!Number.isFinite(currentHa) && !Number.isFinite(targetHa) && !seasonName) return null;
  return {
    currentHa: Number.isFinite(currentHa) ? currentHa : null,
    targetHa: Number.isFinite(targetHa) ? targetHa : null,
    season: seasonName || null,
  };
}

export function normalizeVegetables(json) {
  const districtMaps = {};
  const totals = {};
  let foundAny = false;

  for (const raw of asRows(json)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = lower(raw);
    const name = canonicalName(
      pick(r, ['district', 'district_name', 'districtname', 'dist_name', 'distname', 'adm2_en']),
    );
    let crop = textOf(pick(r, ['crop', 'crop_name', 'cropname', 'vegetable', 'name_of_crop', 'crop_type', 'name']));
    let ha = num(
      pick(r, [
        'extent',
        'extent_ha',
        'extentha',
        'area_ha',
        'area',
        'cultivated_extent',
        'cultivatedextent',
        'cultivation_extent',
        'cultivationextent',
        'sown_extent',
        'sownextent',
        'ha',
      ]),
    );

    // Cropix `crop-cultivation-extent` returns single-key rows like `{ "Brinjal": 5604.332 }`.
    if (!crop || !Number.isFinite(ha)) {
      const entries = Object.entries(raw);
      if (entries.length === 1) {
        const [k, v] = entries[0];
        const parsed = num(v);
        if (k && Number.isFinite(parsed)) {
          crop = String(k).trim();
          ha = parsed;
        }
      }
    }

    if (!crop || !Number.isFinite(ha)) continue;
    foundAny = true;
    // Aggregate duplicate crop entries per district to avoid duplicate React keys.
    if (name) {
      const map = (districtMaps[name] ||= {});
      map[crop] = (map[crop] || 0) + ha;
    }
    totals[crop] = (totals[crop] || 0) + ha;
  }

  if (!foundAny) return null;
  const byDistrict = {};
  for (const [name, map] of Object.entries(districtMaps)) {
    byDistrict[name] = Object.entries(map)
      .map(([crop, ha]) => ({ crop, ha }))
      .sort((a, b) => b.ha - a.ha);
  }
  const national = Object.entries(totals)
    .map(([crop, ha]) => ({ crop, ha }))
    .sort((a, b) => b.ha - a.ha);
  return { byDistrict, national };
}

const MONTHS = ['april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'january', 'february', 'march'];

const YALA_MONTHS = MONTHS.slice(0, 6); // April-September
const MAHA_MONTHS = MONTHS.slice(6); // October-March

/**
 * `/historical/crop-cultivations/cropId/{id}` -> { rows: [{ year, maha, yala }] }, oldest first. The source has one row
 * per agricultural year (April to March; `seasonName` is the label "2024/25", not "Maha" or "Yala") with twelve monthly
 * figures, so Yala is the April-September sum and Maha the October-March sum. `year` is the start year (2024 = 2024/25).
 * Rows with no year or nothing in any month are skipped; duplicate years are added together. Null when nothing is usable.
 */
export function normalizeHistory(json) {
  const byYear = new Map();
  for (const raw of asRows(json)) {
    const r = lower(raw);
    const label = String(pick(r, ['year']) ?? textOf(pick(r, ['seasonname', 'season_name', 'season'])) ?? '');
    const year = Number(label.match(/\d{4}/)?.[0]);
    if (!Number.isFinite(year)) continue;
    const sumOf = (months) => months.reduce((t, m) => t + (Number.isFinite(num(r[m])) ? num(r[m]) : 0), 0);
    const maha = sumOf(MAHA_MONTHS);
    const yala = sumOf(YALA_MONTHS);
    if (maha + yala <= 0) continue;
    const cur = byYear.get(year) ?? { year, maha: 0, yala: 0 };
    cur.maha += maha;
    cur.yala += yala;
    byYear.set(year, cur);
  }
  const rows = [...byYear.values()].sort((a, b) => a.year - b.year);
  return rows.length ? { rows } : null;
}

/**
 * GoviSaviya `/api/prices/market/{market}` -> { market, latestDate, active, items: [{ item, category, unit, date, min,
 * max, price, previous, changePct, series: [{ date, price }] }] }. Wholesale prices in Rs per `unit`. Items without a
 * usable price are skipped; null when nothing is left.
 */
export function normalizeMarketPrices(json) {
  const d = json?.data;
  if (!d || !Array.isArray(d.crops)) return null;
  const items = [];
  for (const c of d.crops) {
    const latest = c?.latest ?? {};
    const min = num(latest.min);
    const max = num(latest.max);
    const price = Number.isFinite(num(latest.price)) ? num(latest.price) : Number.isFinite(min) && Number.isFinite(max) ? (min + max) / 2 : NaN;
    if (!c?.item || !Number.isFinite(price)) continue;
    const previous = num(c.previous?.price);
    const reported = num(c.percentChange);
    items.push({
      item: String(c.item).trim(),
      category: String(c.category ?? '').trim(),
      unit: String(c.unit ?? 'kg').trim() || 'kg',
      date: latest.date ?? d.latestDate ?? null,
      min,
      max,
      price,
      previous,
      changePct: Number.isFinite(reported) ? reported : previous > 0 ? ((price - previous) / previous) * 100 : NaN,
      series: (Array.isArray(c.series) ? c.series : [])
        .map((pt) => ({ date: Array.isArray(pt) ? pt[0] : null, price: num(Array.isArray(pt) ? pt[1] : NaN) }))
        .filter((pt) => pt.date && Number.isFinite(pt.price)),
    });
  }
  return items.length ? { market: String(d.market ?? ''), latestDate: d.latestDate ?? null, active: d.active !== false, items } : null;
}

/**
 * `/crop-look/bi-week-damage-extents/approved/crop-extent/category-type/{type}/season/{id}`
 * -> [{ crop, targetHa, extentHa }]: the DOA's own seasonal target per crop. Null when nothing is usable.
 */
export function normalizeCropExtents(json) {
  const out = [];
  for (const raw of asRows(json)) {
    const r = lower(raw);
    const crop = textOf(pick(r, ['cropname', 'crop_name', 'crop', 'name']));
    const targetHa = num(pick(r, ['targetextent', 'target_extent', 'target']));
    const extentHa = num(pick(r, ['cultivationextent', 'cultivation_extent', 'extent']));
    if (crop && (Number.isFinite(targetHa) || Number.isFinite(extentHa))) out.push({ crop, targetHa, extentHa });
  }
  return out.length > 0 ? out : null;
}

/**
 * `/crop-details/crops` -> [{ id, name }], so a crop name from the vegetable endpoint can be matched to the numeric
 * crop id the per-district endpoint needs. Rows missing either field are skipped; null when nothing usable.
 */
export function normalizeCropList(json) {
  const seen = new Set();
  const out = [];
  for (const raw of asRows(json)) {
    const r = lower(raw);
    const inner = r.crop && typeof r.crop === 'object' ? lower(r.crop) : r;
    // `id` is the numeric key the per-crop endpoints take; `cropId` can be a code string, so it is only a fallback.
    const id = [inner.id, inner.cropid, inner.crop_id].map(num).find(Number.isFinite);
    const name = textOf(pick(inner, ['cropname', 'crop_name', 'name', 'cropnameen', 'description', 'label']));
    if (!Number.isFinite(id) || !name || seen.has(id)) continue;
    seen.add(id);
    const group = textOf(inner.cropsubcategorydto ?? inner.cropsubcategory ?? inner.cropcategory, [
      'name', 'description', 'subcategoryname', 'sub_category_name', 'cropsubcategoryname', 'categoryname', 'label', 'title',
    ]);
    // A signed, expiring storage link: fine to show, not to store long-term.
    const url = String(inner.presignedurl ?? '');
    out.push({ id, name, ...(group && { group }), ...(url.startsWith('https://') && { image: url }) });
  }
  return out.length > 0 ? out : null;
}

/**
 * `/geo-data/agriculture-seasons/all-seasons` -> [{ id, code, name, year, startMs, endMs, type }].
 * Dates are epoch milliseconds so they survive the JSON cache. `type` is derived from the code
 * ("26/27-MAHA" -> 'maha'), because the API has no separate field. Rows missing a field are skipped.
 */
export function normalizeSeasonList(json) {
  const out = [];
  for (const raw of asRows(json)) {
    const r = lower(raw);
    const id = num(r.id);
    const year = num(r.year);
    const name = textOf(pick(r, ['seasonname', 'season_name', 'name']));
    const code = textOf(r.code);
    const startMs = Date.parse(r.startdate ?? '');
    const endMs = Date.parse(r.enddate ?? '');
    if (!Number.isFinite(id) || !Number.isFinite(year) || !name) continue;
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const upper = code.toUpperCase();
    out.push({ id, code, name, year, startMs, endMs, type: upper.includes('MAHA') ? 'maha' : upper.includes('YALA') ? 'yala' : 'unknown' });
  }
  return out.length > 0 ? out : null;
}
