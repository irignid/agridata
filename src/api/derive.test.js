import { describe, expect, it } from 'vitest';
import { currentSeason, deriveKpis, agriYearLabel, deriveCards, findCropId, historyPoints, historyTotals, mergeVeg, yearTotals, findSeason, previousSameSeason } from './derive';

const S = (id, code, name, year, start, end, type) => ({ id, code, name, year, startMs: Date.parse(start), endMs: Date.parse(end), type });
// Real season rows (ids 6-9).
const SEASONS = [
  S(6, '25-YALA', '25Yala', 2025, '2025-03-01', '2025-09-30', 'yala'),
  S(7, '25/26-MAHA', '25/26 Maha', 2025, '2025-09-01', '2026-03-31', 'maha'),
  S(8, '26-YALA', '26Yala', 2026, '2026-03-01', '2026-09-30', 'yala'),
  S(9, '26/27-MAHA', '26/27 Maha', 2026, '2026-09-01', '2027-03-31', 'maha'),
];

describe('season helpers', () => {
  it('finds the season containing a date (20 Dec 2026 is 26/27 Maha)', () => {
    expect(currentSeason(SEASONS, Date.parse('2026-12-20'))?.id).toBe(9);
  });
  it('prefers the later-starting season in the September overlap', () => {
    expect(currentSeason(SEASONS, Date.parse('2026-09-15'))?.id).toBe(9);
  });
  it('returns null outside every season or for no list', () => {
    expect(currentSeason(SEASONS, Date.parse('2020-01-01'))).toBeNull();
    expect(currentSeason(null)).toBeNull();
  });
  it('finds last year\'s matching season', () => {
    expect(previousSameSeason(SEASONS, SEASONS[3])?.id).toBe(7);
    expect(previousSameSeason(SEASONS, SEASONS[2])?.id).toBe(6);
    expect(previousSameSeason(SEASONS, SEASONS[0])).toBeNull();
    expect(previousSameSeason(SEASONS, { ...SEASONS[3], type: 'unknown' })).toBeNull();
  });
  it('looks up a season by id, as number or string', () => {
    expect(findSeason(SEASONS, '7')?.name).toBe('25/26 Maha');
    expect(findSeason(SEASONS, 7)?.name).toBe('25/26 Maha');
    expect(findSeason(SEASONS, 99)).toBeNull();
    expect(findSeason(undefined, 7)).toBeNull();
  });
});

describe('deriveKpis season labelling', () => {
  const districts = { byDistrict: { Kandy: { sownHa: 100 }, Matale: { sownHa: 300 } } };
  const NOW = Date.parse('2026-12-20');

  it('names the season the data belongs to, not today\'s calendar season, and marks it completed', () => {
    const k = deriveKpis({ districts, season: null, veg: null, seasonMeta: SEASONS[1], nowMs: NOW });
    expect(k.season.name).toBe('25/26 Maha');
    expect(k.season.stage).toBe('Completed');
  });
  it('keeps a calendar stage for a season still running', () => {
    const k = deriveKpis({ districts, season: null, veg: null, seasonMeta: SEASONS[3], nowMs: NOW });
    expect(k.season.name).toBe('26/27 Maha');
    expect(k.season.stage).not.toBe('Completed');
  });
  it('falls back to the response name, then the calendar, when the season list is missing', () => {
    expect(deriveKpis({ districts, season: { season: 'From response' }, veg: null, nowMs: NOW }).season.name).toBe('From response');
    expect(deriveKpis({ districts, season: null, veg: null, nowMs: NOW }).season.name).toBe('Maha 2026/27');
  });
  it('says whether the total is for the season or a whole-year district sum', () => {
    expect(deriveKpis({ districts, season: { currentHa: 500, targetHa: 1000 }, veg: null, nowMs: NOW })).toMatchObject({ totalHa: 500, totalBasis: 'season', targetHa: 1000 });
    expect(deriveKpis({ districts, season: null, veg: null, nowMs: NOW })).toMatchObject({ totalHa: 400, totalBasis: 'year' });
  });
});

describe('findCropId', () => {
  it('matches by name from the crop list, ignoring case and spacing', () => {
    expect(findCropId('Brinjal', [{ id: 7, name: 'brinjal' }])).toBe(7);
    expect(findCropId('Big Onion', [{ id: 44, name: 'Big  Onion' }])).toBe(44);
  });
  it('falls back to the confirmed ids, then null', () => {
    expect(findCropId('Big Onion', null)).toBe(4);
    expect(findCropId('Paddy', [])).toBe(1);
    expect(findCropId('Brinjal', null)).toBeNull();
  });
});

describe('findCropId (near matches)', () => {
  const list = [{ id: 31, name: 'Pumpkin (Wattakka)' }, { id: 5, name: 'Onion' }, { id: 6, name: 'Red Onion' }];
  it('accepts one unambiguous containing match', () => {
    expect(findCropId('Pumpkin', list)).toBe(31);
  });
  it('refuses an ambiguous one', () => {
    expect(findCropId('Onion Leeks', [{ id: 1, name: 'Onion' }, { id: 2, name: 'Onion Leeks Early' }, { id: 3, name: 'Onion Leeks Late' }])).toBeNull();
  });
});

describe('deriveCards', () => {
  const paddy = { name: 'Paddy', hasSeason: true, currentHa: 829054, baselineHa: 853160, kind: 'target', risk: { gapPct: -2.8 } };
  const pumpkin = { name: 'Pumpkin', hasSeason: true, currentHa: 4144, baselineHa: 1845, kind: 'season', risk: { gapPct: 124.6 } };
  const leeks = { name: 'Leeks', hasSeason: false };
  it('uses the DOA target on the data season (paddy)', () => {
    const c = deriveCards({ option: paddy, year: null, rank: 1, count: 8 });
    expect(c.basis).toBe('season');
    expect(c.targetHa).toBe(853160);
    expect(c.progress).toBeCloseTo(0.9717, 3);
    expect(c.pctOfTarget).toBeCloseTo(97.17, 1);
  });
  it('compares with last season when there is no target', () => {
    const c = deriveCards({ option: pumpkin, year: null, rank: 4, count: 8 });
    expect(c.baselineHa).toBe(1845);
    expect(c.targetHa).toBeNull();
    expect(c.gapPct).toBeCloseTo(124.6, 1);
  });
  it('switches to yearly totals for another year, or for a crop with no season figures', () => {
    const t = { sown: 110, maha: 60, yala: 50 };
    const old = deriveCards({ option: paddy, year: 2023, totals: t, prevTotals: { sown: 100 }, rank: 1, count: 8 });
    expect(old).toMatchObject({ basis: 'year', ha: 110, maha: 60, yala: 50 });
    expect(old.changePct).toBeCloseTo(10, 5);
    expect(deriveCards({ option: leeks, year: null, totals: t, prevTotals: null, rank: 0, count: 8 }).basis).toBe('year');
  });
  it('gives no change % without a previous-year total, and null without a crop', () => {
    expect(deriveCards({ option: leeks, year: null, totals: { sown: 5, maha: 5, yala: 0 }, prevTotals: null, count: 1 }).changePct).toBeNull();
    expect(deriveCards({ option: null, year: null })).toBeNull();
  });
});

describe('yearTotals', () => {
  const data = { byDistrict: { Kandy: { sownHa: 8, mahaHa: 3, yalaHa: 5 }, Galle: { sownHa: 2, mahaHa: 2, yalaHa: NaN } } };
  it('sums nationally or for one district, and is null when there is nothing', () => {
    expect(yearTotals(data)).toEqual({ sown: 10, maha: 5, yala: 5 });
    expect(yearTotals(data, 'Kandy')).toEqual({ sown: 8, maha: 3, yala: 5 });
    expect(yearTotals(data, 'Jaffna')).toBeNull();
    expect(yearTotals(null)).toBeNull();
  });
});

describe('national history helpers', () => {
  const history = { rows: [{ year: 2021, maha: 10, yala: 0 }, { year: 2022, maha: 30, yala: 20 }, { year: 2023, maha: 0, yala: 5 }] };
  it('labels agricultural years', () => {
    expect(agriYearLabel(2024)).toBe('2024/25');
    expect(agriYearLabel(2024, true)).toBe('24/25');
    expect(agriYearLabel(1999)).toBe('1999/00');
  });
  it('totals a year, and is null for a year that is not in the data', () => {
    expect(historyTotals(history, '2022')).toEqual({ maha: 30, yala: 20, sown: 50 });
    expect(historyTotals(history, 2023)).toEqual({ maha: 0, yala: 5, sown: 5 });
    expect(historyTotals(history, '1999')).toBeNull();
    expect(historyTotals(null, 2022)).toBeNull();
  });
  it('lists the latest years oldest-first, only those the API has', () => {
    expect(historyPoints(history).map((p) => p.year)).toEqual(['2021', '2022', '2023']);
    expect(historyPoints(history, 2).map((p) => p.year)).toEqual(['2022', '2023']);
    expect(historyPoints(history)[1]).toMatchObject({ status: 'ready', label: '2022/23', short: '22/23', maha: 30, yala: 20, sown: 50 });
    expect(historyPoints(null)).toEqual([]);
  });
});

describe('mergeVeg', () => {
  const low = { byDistrict: {}, national: [{ crop: 'Brinjal', ha: 5000 }, { crop: 'Okra', ha: 900 }] };
  const up = { byDistrict: {}, national: [{ crop: 'Carrot', ha: 1500 }, { crop: 'Okra', ha: 1 }] };
  it('combines categories, keeps the first of a duplicate, and sorts by area', () => {
    expect(mergeVeg(low, up).national.map((r) => r.crop)).toEqual(['Brinjal', 'Carrot', 'Okra']);
    expect(mergeVeg(low, up).national.find((r) => r.crop === 'Okra').ha).toBe(900);
  });
  it('copes with a category that did not load', () => {
    expect(mergeVeg(low, null).national).toHaveLength(2);
    expect(mergeVeg(null, null)).toBeNull();
  });
});
