import { describe, expect, it } from 'vitest';
import { normalizeCropExtents, normalizeCropList, normalizeHistory, normalizeMarketPrices, normalizeDistricts, normalizeSeasonList, normalizeVegetables } from './normalize';
import { DISTRICTS } from '../data/districts';

// Real response: paddy (crop id 1), year 2025, from /district-comparison-cultivation-per-year. 24 districts (no Jaffna).
const row = (district, mahaTotal, yalaTotal) => ({ year: '2025', district, mahaTotal, yalaTotal });
const PADDY = {
  message: null,
  resultStatus: 'SUCCESSFUL',
  payloadDto: [
    row('Moneragala', 7755.8, 58504.31000000002), row('Ampara', 4151.9, 256627.18999999983), row('Polonnaruwa', 2521, 307803.3900000001),
    row('Trincomalee', 1003.2, 173814.98000000004), row('Matale', 426.7, 64048.38599999997), row('Anuradhapura', 5664.4, 317407.51999999996),
    row('Hambantota', 402.6, 190318.20999999996), row('Gampaha', 13.8, 35292.67199999999), row('Ratnapura', 3, 46231.98099999999),
    row('Kegalle', 0, 21570.55), row('Mullaitivu', 148, 46618.18399999999), row('Galle', 0, 16961.529999999995),
    row('Kurunegala', 2155.5, 316355.4800000004), row('Nuwara Eliya', 0, 3275.6000000000004), row('Batticaloa', 0, 185774.2200000001),
    row('Kilinochchi', 69, 46199.349999999984), row('Vavuniya', 40, 38365.29999999999), row('Badulla', 0, 48356.88200000001),
    row('Kandy', 48, 27581.374), row('Kalutara', 5.8, 24290.665999999994), row('Puttalam', 49.7, 76312.59),
    row('Mannar', 0, 12782.9), row('Matara', 0, 42574.40000000001), row('Colombo', 1, 8712.417999999998),
  ],
};

describe('normalizeDistricts (real paddy response)', () => {
  const out = normalizeDistricts(PADDY);

  it('recognises every district, including the DOA spelling "Moneragala"', () => {
    expect(Object.keys(out.byDistrict)).toHaveLength(24);
    expect(out.byDistrict.Monaragala.mahaHa).toBeCloseTo(7755.8, 6);
    expect(out.byDistrict.Jaffna).toBeUndefined();
    for (const name of Object.keys(out.byDistrict)) expect(DISTRICTS.some((d) => d.name === name)).toBe(true);
  });
  it('sums Maha and Yala into the sown area and keeps the split', () => {
    const a = out.byDistrict.Anuradhapura;
    expect(a.mahaHa).toBeCloseTo(5664.4, 6);
    expect(a.yalaHa).toBeCloseTo(317407.52, 6);
    expect(a.sownHa).toBeCloseTo(323071.92, 6);
  });
  it('does not invent harvested area or yield the endpoint does not return', () => {
    const a = out.byDistrict.Anuradhapura;
    expect(Number.isNaN(a.harvestedHa)).toBe(true);
    expect(Number.isNaN(a.yieldKgHa)).toBe(true);
  });
  it('still reports an explicit harvested figure when the endpoint has one', () => {
    const r = normalizeDistricts({ payloadDto: [{ district: 'Kandy', sown_extent: 100, harvested_extent: 90 }] });
    expect(r.byDistrict.Kandy).toMatchObject({ sownHa: 100, harvestedHa: 90 });
  });
  it('returns null for an empty or unrecognised payload', () => {
    expect(normalizeDistricts({ payloadDto: [] })).toBeNull();
    expect(normalizeDistricts({ payloadDto: [{ district: 'Atlantis', mahaTotal: 1, yalaTotal: 1 }] })).toBeNull();
  });
});

describe('normalizeVegetables', () => {
  it('reads single-key crop rows and totals duplicates', () => {
    const out = normalizeVegetables({ payloadDto: [{ Brinjal: 5604.332 }, { Tomato: 3100.5 }, { Brinjal: 10 }] });
    expect(out.national[0]).toEqual({ crop: 'Brinjal', ha: 5614.332 });
    expect(out.national).toHaveLength(2);
    expect(out.byDistrict).toEqual({});
  });
  it('returns null when nothing is recognisable', () => {
    expect(normalizeVegetables({ payloadDto: [{ a: 1, b: 2 }] })).toBeNull();
  });
});

describe('normalizeSeasonList (real all-seasons rows)', () => {
  const RAW = [
    { id: 8, code: '26-YALA', year: 2026, month: 3, seasonName: '26Yala', startDate: '2026-03-01T00:00:00.000+00:00', endDate: '2026-09-30T00:00:00.000+00:00' },
    { id: 9, code: '26/27-MAHA', year: 2026, month: 9, seasonName: '26/27 Maha', startDate: '2026-09-01T00:00:00.000+00:00', endDate: '2027-03-31T00:00:00.000+00:00' },
  ];
  it('maps fields, turns dates into epoch ms (JSON-cache safe) and derives the type', () => {
    const [yala, maha] = normalizeSeasonList({ payloadDto: RAW });
    expect(maha).toMatchObject({ id: 9, code: '26/27-MAHA', name: '26/27 Maha', year: 2026, type: 'maha' });
    expect(maha.startMs).toBe(Date.UTC(2026, 8, 1));
    expect(yala.type).toBe('yala');
    expect(JSON.parse(JSON.stringify(maha))).toEqual(maha);
  });
  it('skips rows with bad dates or missing names, and returns null when none are usable', () => {
    expect(normalizeSeasonList({ payloadDto: [{ ...RAW[0], startDate: 'soon' }, { ...RAW[1], seasonName: '' }] })).toBeNull();
    expect(normalizeSeasonList({ payloadDto: [{ ...RAW[0], startDate: 'soon' }, RAW[1]] })).toHaveLength(1);
  });
});

describe('normalizeCropList', () => {
  it('reads id and name from flat or wrapped rows, dropping duplicates and unusable rows', () => {
    const out = normalizeCropList({
      content: [{ id: 4, name: 'Big Onion' }, { cropId: 7, cropName: 'Brinjal' }, { crop: { id: 9, name: 'Tomato' } }, { id: 4, name: 'Big Onion' }, { name: 'No id' }],
    });
    expect(out).toEqual([{ id: 4, name: 'Big Onion' }, { id: 7, name: 'Brinjal' }, { id: 9, name: 'Tomato' }]);
  });
  it('returns null when nothing is usable', () => {
    expect(normalizeCropList({ content: [] })).toBeNull();
  });
});

describe('normalizeCropList ids', () => {
  it('prefers the numeric id over a code-style cropId', () => {
    expect(normalizeCropList({ payloadDto: [{ id: 12, cropId: 'CRP-012', description: 'Pumpkin' }] })).toEqual([{ id: 12, name: 'Pumpkin' }]);
  });
});

describe('normalizeCropExtents (real shape: cropName, targetExtent, cultivationExtent)', () => {
  it('reads the DOA target and extent per crop', () => {
    const out = normalizeCropExtents({ payloadDto: [{ cropName: 'Brinjal', targetExtent: 2500, cultivationExtent: 5604.3 }, { cropName: '', targetExtent: 1 }] });
    expect(out).toEqual([{ crop: 'Brinjal', targetHa: 2500, extentHa: 5604.3 }]);
  });
  it('returns null for an empty payload', () => {
    expect(normalizeCropExtents({ payloadDto: [] })).toBeNull();
  });
});

describe('normalizeCropList groups', () => {
  it('keeps the sub-category as a group when the row has one', () => {
    const out = normalizeCropList({ payloadDto: [{ id: 3, description: 'Leeks', cropSubCategoryDTO: { id: 2, name: 'Up Country Vegetables' } }, { id: 4, description: 'Big Onion' }] });
    expect(out).toEqual([{ id: 3, name: 'Leeks', group: 'Up Country Vegetables' }, { id: 4, name: 'Big Onion' }]);
  });
});

describe('normalizeHistory (real shape: one row per agricultural year; seasonName is "2024/25")', () => {
  const months = (o) => ({ april: 0, may: 0, june: 0, july: 0, august: 0, september: 0, october: 0, november: 0, december: 0, january: 0, february: 0, march: 0, ...o });
  it('splits the months into Yala (April-September) and Maha (October-March)', () => {
    const out = normalizeHistory({ payloadDto: [
      { seasonName: '2023/24', year: 2023, cropName: 'Paddy', ...months({ april: 10, may: 20, october: 100, november: 200, december: 50, march: 5 }) },
    ] });
    expect(out.rows).toEqual([{ year: 2023, maha: 355, yala: 30 }]);
  });
  it('returns years oldest first and adds duplicate years together', () => {
    const out = normalizeHistory({ payloadDto: [
      { seasonName: '2024/25', year: 2024, ...months({ may: 4 }) },
      { seasonName: '2022/23', year: 2022, ...months({ may: 1 }) },
      { seasonName: '2022/23', year: 2022, ...months({ january: 2 }) },
    ] });
    expect(out.rows).toEqual([{ year: 2022, maha: 2, yala: 1 }, { year: 2024, maha: 0, yala: 4 }]);
  });
  it('falls back to the season label when the year field is missing', () => {
    expect(normalizeHistory({ payloadDto: [{ seasonName: '2019/20', ...months({ june: 3 }) }] }).rows).toEqual([{ year: 2019, maha: 0, yala: 3 }]);
  });
  it('skips rows with no year or nothing in any month, and is null when nothing is left', () => {
    expect(normalizeHistory({ payloadDto: [{ seasonName: 'Annual', ...months({ may: 5 }) }, { year: 2023, ...months({}) }] })).toBeNull();
    expect(normalizeHistory({ payloadDto: [] })).toBeNull();
  });
});

describe('normalizeMarketPrices (real shape from GoviSaviya)', () => {
  const beans = {
    item: 'Beans', category: 'Up Country', unit: 'kg',
    latest: { date: '2026-12-22', min: 1100, max: 1200, price: 1150 }, previous: { date: '2026-12-21', price: 1050 }, percentChange: 9.5,
    series: [['2026-11-28', 300], ['2026-11-29', 280], ['2026-12-02', 365]],
  };
  const body = (crops, extra = {}) => ({ status: 'ok', data: { market: 'Nuwaraeliya', latestDate: '2026-12-22', active: true, listed: crops.length, activeDays: 20, crops, ...extra } });

  it('reads the item, unit, price range, change and trend', () => {
    const out = normalizeMarketPrices(body([beans]));
    expect(out).toMatchObject({ market: 'Nuwaraeliya', latestDate: '2026-12-22', active: true });
    expect(out.items[0]).toMatchObject({ item: 'Beans', category: 'Up Country', unit: 'kg', date: '2026-12-22', min: 1100, max: 1200, price: 1150, previous: 1050, changePct: 9.5 });
    expect(out.items[0].series).toEqual([{ date: '2026-11-28', price: 300 }, { date: '2026-11-29', price: 280 }, { date: '2026-12-02', price: 365 }]);
  });
  it('uses the middle of the range when no price is given, and works out the change itself when it is missing', () => {
    const out = normalizeMarketPrices(body([{ item: 'Leeks', unit: 'kg', latest: { date: '2026-12-22', min: 100, max: 200 }, previous: { price: 120 } }]));
    expect(out.items[0].price).toBe(150);
    expect(out.items[0].changePct).toBeCloseTo(25, 5);
    expect(out.items[0].series).toEqual([]);
  });
  it('skips items with no usable price and keeps the rest', () => {
    const out = normalizeMarketPrices(body([{ item: 'Broken', latest: {} }, { latest: { price: 5 } }, beans]));
    expect(out.items.map((i) => i.item)).toEqual(['Beans']);
  });
  it('is null when the response is not a market, or has nothing priced', () => {
    expect(normalizeMarketPrices({ status: 'error' })).toBeNull();
    expect(normalizeMarketPrices(body([]))).toBeNull();
    expect(normalizeMarketPrices(null)).toBeNull();
  });
  it('passes an inactive market through, so the app can decide what to do', () => {
    expect(normalizeMarketPrices(body([beans], { active: false })).active).toBe(false);
  });
});
