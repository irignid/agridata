import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DistrictPanel from './DistrictPanel';
import Map from './Map';
import CropPanel from './CropPanel';
import CropCards from './CropCards';
import HistoryChart from './HistoryChart';
import { filterAndSortCrops } from './CropPicker';
import { deriveCards } from '../api/derive';

const strip = (html) => html.replace(/<!-- -->/g, '');

const detail = {
  name: 'Anuradhapura', province: 'North Central', hasData: true,
  sownHa: 330000, mahaHa: 5664.4, yalaHa: 324335.6, harvestedHa: NaN, yieldKgHa: NaN, productionMt: NaN,
  sharePct: 12.3, rank: 1, count: 24, nationalAvgYield: NaN,
};
const panel = (d, extra = {}) => strip(renderToString(h(DistrictPanel, { detail: d, onClose() {}, source: 'live', fetchedAt: Date.now(), ...extra })));

describe('DistrictPanel', () => {
  const html = panel(detail);
  it('shows the figures the API returned, including the Maha/Yala split', () => {
    for (const label of ['Area sown', 'Maha', 'Yala']) expect(html).toContain(label);
  });
  it('hides harvested, yield and production when they were not returned (nothing is made up)', () => {
    for (const label of ['Harvested', 'Avg yield', 'Production']) expect(html).not.toContain(label);
  });
  it('shows them when the data has them', () => {
    const full = panel({ ...detail, harvestedHa: 90, yieldKgHa: 4000, productionMt: 360 });
    for (const label of ['Harvested', 'Avg yield', 'Production']) expect(full).toContain(label);
  });
  it('orders the tiles: Area sown, Rank, Yala, Maha', () => {
    const at = (label) => html.indexOf(`>${label}<`);
    expect(at('Area sown')).toBeGreaterThan(-1);
    expect(at('Rank by area')).toBeGreaterThan(at('Area sown'));
    expect(at('Yala')).toBeGreaterThan(at('Rank by area'));
    expect(at('Maha')).toBeGreaterThan(at('Yala'));
  });
  it('shows the rank among districts, and drops the tile when there is none', () => {
    expect(html).toContain('#1 of 24');
    expect(panel({ ...detail, rank: null })).not.toContain('Rank by area');
  });
  it('names the selected crop when the district has none', () => {
    expect(panel({ ...detail, hasData: false }, { cropName: 'Brinjal' })).toContain('No brinjal figures');
  });
});

describe('Map metric toggle', () => {
  const props = { geoState: { loading: true, geo: null }, values: {}, metric: 'area', onMetric() {}, onSelect() {} };
  it('offers only metrics that have data', () => {
    const html = renderToString(h(Map, { ...props, available: ['area', 'maha', 'yala'] }));
    expect(html).toContain('Maha');
    expect(html).toContain('Yala');
    expect(html).not.toContain('Avg yield');
  });
  it('offers just the default metric before any data has arrived', () => {
    const html = renderToString(h(Map, { ...props, available: [] }));
    expect(html).toContain('Area sown');
    expect(html).not.toContain('Maha');
  });
});

const NO = { score: null, level: 'none', gapPct: null };
const paddy = { id: 'paddy', name: 'Paddy', group: 'Paddy', hasSeason: true, currentHa: 829054, baselineHa: 853160, kind: 'target', tag: { form: 'dry paddy grain', perishability: 'storable' }, risk: { score: 0, level: 'low', gapPct: -2.8 } };
const tomato = { id: 'veg:tomato', name: 'Tomato', group: 'Vegetables', hasSeason: true, currentHa: 300, baselineHa: 200, kind: 'season', tag: { form: 'fresh', perishability: 'perishable' }, risk: { score: 42, level: 'medium', gapPct: 50 } };
const leeks = { id: 'c:9', name: 'Leeks', group: 'Up-country vegetables', hasSeason: false, currentHa: null, baselineHa: null, kind: null, tag: { form: 'x', perishability: 'moderate' }, risk: NO };
const history = { points: [{ year: '2023', label: '2023/24', short: '23/24', status: 'ready', maha: 800, yala: 440, sown: 1240 }, { year: '2024', label: '2024/25', short: '24/25', status: 'loading' }], selectedYear: '2023', onSelect() {}, onTogglePlay() {}, playing: false, canPlay: false };

describe('CropPanel', () => {
  it('shows the picker, the glut risk and the target baseline for a crop with season figures', () => {
    const html = strip(renderToString(h(CropPanel, { option: paddy, options: [paddy, tomato], onSelect() {}, baselineLabel: 'Maha 24/25', history })));
    for (const text of ['Paddy', 'DOA target', '829,054', 'low', 'History']) expect(html).toContain(text);
  });
  it('explains itself, instead of showing a score, for a crop without season figures', () => {
    const html = renderToString(h(CropPanel, { option: leeks, options: [leeks], onSelect() {}, baselineLabel: 'Maha 24/25', history }));
    expect(html).toContain('No season figures for this crop');
    expect(html).not.toContain('Glut risk');
  });
});

describe('HistoryChart', () => {
  const html = strip(renderToString(h(HistoryChart, { ...history, title: 'History · Tomato · national' })));
  it('lists every year and marks the selected one', () => {
    expect(html).toContain('23/24');
    expect(html).toContain('24/25');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
  it('captions the selected year with its real totals', () => {
    expect(html).toContain('2023/24: 1,240 ha');
    expect(html).toContain('Yala = April–September');
    expect(html).toContain('Maha 800 · Yala 440');
  });
  it('shows a message instead of empty bars when there is no history', () => {
    const none = strip(renderToString(h(HistoryChart, { ...history, points: [], message: 'No yearly history for this crop.', title: 't' })));
    expect(none).toContain('No yearly history for this crop.');
    expect(none).not.toContain('aria-pressed');
  });
});

describe('CropCards', () => {
  const season = { name: '25/26 Maha', stage: 'Completed' };
  it('shows the DOA target and % of target for paddy on the data season', () => {
    const cards = deriveCards({ option: paddy, year: null, totals: null, prevTotals: null, rank: 1, count: 8 });
    const html = strip(renderToString(h(CropCards, { cards, option: paddy, yearLabel: '2025', prevLabel: '', season, baselineLabel: '24/25 Maha' })));
    for (const text of ['target 853,160 ha', '97.2% of target', 'Completed', '#1 of 8 by area']) expect(html).toContain(text);
  });
  it('shows Maha + Yala totals for a chosen agricultural year, with the change on the year before', () => {
    const cards = deriveCards({ option: paddy, year: 2023, totals: { sown: 110, maha: 60, yala: 50 }, prevTotals: { sown: 100 }, rank: 1, count: 8 });
    const html = strip(renderToString(h(CropCards, { cards, option: paddy, yearLabel: '2023/24', prevLabel: '2022/23', season, baselineLabel: '24/25 Maha' })));
    for (const text of ['2023/24', 'Maha + Yala', '+10.0% vs 2022/23', 'Maha 60 · Yala 50']) expect(html).toContain(text);
  });
});

describe('filterAndSortCrops', () => {
  const list = [paddy, tomato, leeks];
  it('searches by English or local name', () => {
    expect(filterAndSortCrops(list, { q: 'tom' }).map((c) => c.id)).toEqual(['veg:tomato']);
    expect(filterAndSortCrops(list, { q: 'ලීක්ස්', localName: (n) => (n === 'Leeks' ? 'ලීක්ස්' : n) }).map((c) => c.id)).toEqual(['c:9']);
  });
  it('filters by group and to crops with season figures', () => {
    expect(filterAndSortCrops(list, { group: 'Up-country vegetables' }).map((c) => c.id)).toEqual(['c:9']);
    expect(filterAndSortCrops(list, { seasonOnly: true }).map((c) => c.id)).toEqual(['paddy', 'veg:tomato']);
  });
  it('sorts A–Z, by area and by glut risk, with unscored crops last', () => {
    expect(filterAndSortCrops(list, { sort: 'az' }).map((c) => c.id)).toEqual(['c:9', 'paddy', 'veg:tomato']);
    expect(filterAndSortCrops(list, { sort: 'area' }).map((c) => c.id)).toEqual(['paddy', 'veg:tomato', 'c:9']);
    expect(filterAndSortCrops(list, { sort: 'risk' }).map((c) => c.id)).toEqual(['veg:tomato', 'paddy', 'c:9']);
  });
});
