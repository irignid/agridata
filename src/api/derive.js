import { cropSlug } from '../risk/glutRisk';

const NUMBER_FMT = new Intl.NumberFormat('en-LK');

export const fmtInt = (n) => (Number.isFinite(n) ? NUMBER_FMT.format(Math.round(n)) : '—');

/** Maha (≈ Sep–Mar) and Yala (≈ Apr–Aug) season label + stage for a date. */
export function seasonInfo(date = new Date()) {
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  if (m >= 4 && m <= 8) {
    const stage = m <= 5 ? 'Sowing' : m <= 7 ? 'Growing' : 'Harvest';
    return { name: `Yala ${y}`, stage };
  }
  const start = m >= 9 ? y : y - 1;
  const label = `Maha ${start}/${String(start + 1).slice(2)}`;
  const stage = m === 9 || m === 10 ? 'Land preparation' : m >= 11 || m === 1 ? 'Growing' : 'Harvest';
  return { name: label, stage };
}

export const findSeason = (seasons, id) => seasons?.find((s) => String(s.id) === String(id)) ?? null;

/** The season containing `nowMs`. Yala and Maha overlap in September, so the one that started later wins. */
export function currentSeason(seasons, nowMs = Date.now()) {
  const active = (seasons ?? []).filter((s) => s.startMs <= nowMs && nowMs <= s.endMs);
  return active.length ? active.reduce((a, b) => (b.startMs > a.startMs ? b : a)) : null;
}

/** The same kind of season one year earlier (Maha 26/27 -> Maha 25/26), or null. */
export function previousSameSeason(seasons, season) {
  if (!season || season.type === 'unknown') return null;
  const matches = (seasons ?? []).filter((s) => s.type === season.type && s.year === season.year - 1);
  return matches.sort((a, b) => b.startMs - a.startMs)[0] ?? null;
}

/**
 * `seasonMeta` is the season (from the all-seasons list) that the data endpoints are pinned to (SEASON_ID).
 * Labelling by it keeps the KPI honest: the numbers belong to that season, not to today's calendar season.
 */
export function deriveKpis({ districts, season, veg, seasonMeta, nowMs = Date.now() }) {
  const districtRows = districts?.byDistrict ? Object.values(districts.byDistrict) : [];
  const hasDistricts = districtRows.length > 0;
  const paddyHa = hasDistricts ? districtRows.reduce((a, d) => a + (Number.isFinite(d.sownHa) ? d.sownHa : 0), 0) : null;
  const totalBasis = Number.isFinite(season?.currentHa) ? 'season' : 'year'; // district rows are a whole-year Maha + Yala sum
  const totalHa = totalBasis === 'season' ? season.currentHa : paddyHa;
  const targetHa = Number.isFinite(season?.targetHa) && season.targetHa > 0 ? season.targetHa : null;

  const candidates = [
    ...(hasDistricts ? [{ name: 'Paddy', ha: paddyHa }] : []),
    ...(veg?.national ?? []).map((v) => ({ name: v.crop, ha: v.ha })),
  ].filter((c) => c.name && Number.isFinite(c.ha));
  const top = candidates.sort((a, b) => b.ha - a.ha)[0] ?? null;

  const info = seasonInfo(new Date(nowMs));
  const completed = Boolean(seasonMeta) && Number.isFinite(seasonMeta.endMs) && nowMs > seasonMeta.endMs;
  const progress = targetHa != null && Number.isFinite(totalHa) ? totalHa / targetHa : null;
  return {
    totalHa,
    totalBasis,
    targetHa,
    topCrop: top,
    season: { name: seasonMeta?.name || season?.season || info.name, stage: completed ? 'Completed' : info.stage, progress },
  };
}

/** Crop ids confirmed against the live API (see scripts/survey3.txt); used when the crop list lacks a crop. */
const KNOWN_CROP_IDS = { paddy: 1, 'big-onion': 4 };

/** Numeric crop id for a crop name: the crop list first, then the confirmed ids. Null when unknown. */
export function findCropId(name, cropList) {
  const slug = cropSlug(name);
  const list = cropList ?? [];
  const exact = list.find((c) => cropSlug(c.name) === slug);
  if (exact) return exact.id;
  if (KNOWN_CROP_IDS[slug] != null) return KNOWN_CROP_IDS[slug];
  // The master list may spell a crop a little differently ("Pumpkin (Wattakka)"): accept one unambiguous containing match.
  if (slug.length >= 4) {
    const near = list.filter((c) => {
      const s = cropSlug(c.name);
      return s.startsWith(`${slug}-`) || s.endsWith(`-${slug}`) || slug.startsWith(`${s}-`) || slug.endsWith(`-${s}`);
    });
    if (near.length === 1) return near[0].id;
  }
  return null;
}

/** Combine vegetable results from several categories (low-country + up-country...). Null when none loaded. */
export function mergeVeg(...parts) {
  const list = parts.filter(Boolean);
  if (!list.length) return null;
  const seen = new Set();
  const national = [];
  const byDistrict = {};
  for (const p of list) {
    for (const row of p.national ?? []) {
      const slug = cropSlug(row.crop);
      if (!seen.has(slug)) {
        seen.add(slug);
        national.push(row);
      }
    }
    for (const [district, rows] of Object.entries(p.byDistrict ?? {})) byDistrict[district] = [...(byDistrict[district] ?? []), ...rows];
  }
  national.sort((a, b) => b.ha - a.ha);
  return { byDistrict, national };
}

/** Maha, Yala and Maha+Yala totals for a year's district data: nationally, or for one district. Null when it has no rows. */
export function yearTotals(data, district) {
  const by = data?.byDistrict;
  if (!by) return null;
  const rows = district ? (by[district] ? [by[district]] : []) : Object.values(by);
  if (!rows.length) return null;
  const sum = (k) => rows.reduce((t, d) => t + (Number.isFinite(d[k]) ? d[k] : 0), 0);
  return { sown: sum('sownHa'), maha: sum('mahaHa'), yala: sum('yalaHa') };
}

/** "2024/25" (or "24/25" when short) for the agricultural year that starts in `year`. */
export function agriYearLabel(year, short = false) {
  const y = Number(year);
  const next = String(y + 1).slice(-2);
  return short ? `${String(y).slice(-2)}/${next}` : `${y}/${next}`;
}

/** Maha, Yala and Maha+Yala for one agricultural year of national history. Null when the year is not in the data. */
export function historyTotals(history, year) {
  const row = (history?.rows ?? []).find((r) => r.year === Number(year));
  return row ? { maha: row.maha, yala: row.yala, sown: row.maha + row.yala } : null;
}

/** Chart points for the latest `n` agricultural years of history, oldest first. */
export function historyPoints(history, n = 8) {
  return (history?.rows ?? []).slice(-n).map((r) => ({
    year: String(r.year),
    label: agriYearLabel(r.year),
    short: agriYearLabel(r.year, true),
    status: 'ready',
    ...historyTotals(history, r.year),
  }));
}

/**
 * Raw numbers for the three top cards; the component turns them into (translated) text.
 * 'season' basis = this season's DOA figures (area, target or last-season baseline); 'year' basis = Maha + Yala
 * totals for a chosen year of history (or the district year), with its change on the year before.
 */
export function deriveCards({ option, year, totals, prevTotals, rank, count }) {
  if (!option) return null;
  // `year` null = the current season; otherwise a chosen year of history (or the district year for crops with no season data).
  const basis = option.hasSeason && year == null ? 'season' : 'year';
  if (basis === 'season') {
    const hasBase = option.baselineHa != null && option.baselineHa > 0;
    const isTarget = option.kind === 'target' && hasBase;
    return {
      basis,
      ha: option.currentHa,
      targetHa: isTarget ? option.baselineHa : null,
      baselineHa: hasBase && !isTarget ? option.baselineHa : null,
      progress: isTarget ? Math.min(option.currentHa / option.baselineHa, 1) : undefined,
      pctOfTarget: isTarget ? (option.currentHa / option.baselineHa) * 100 : null,
      gapPct: hasBase && !isTarget ? ((option.currentHa - option.baselineHa) / option.baselineHa) * 100 : null,
      rank: rank || null,
      count,
    };
  }
  const prev = prevTotals?.sown;
  return {
    basis,
    ha: totals ? totals.sown : NaN,
    changePct: totals && prev > 0 ? ((totals.sown - prev) / prev) * 100 : null,
    maha: totals ? totals.maha : NaN,
    yala: totals ? totals.yala : NaN,
    rank: null,
    count,
  };
}
