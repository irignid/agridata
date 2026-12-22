import { describe, expect, it } from 'vitest';
import { buildCropOptions, cropRiskList } from './cropRisks';

const veg = { byDistrict: {}, national: [{ crop: 'Big Onion', ha: 1400 }, { crop: 'Tomato', ha: 300 }, { crop: 'Brinjal', ha: 50 }] };
const vegBaseline = { byDistrict: {}, national: [{ crop: 'Big Onion', ha: 1000 }, { crop: 'Tomato', ha: 400 }] };

describe('cropRiskList', () => {
  const list = cropRiskList({ paddy: { currentHa: 829054, targetHa: 853160 }, veg, vegBaseline });
  it('lists paddy first, then vegetables in area order', () => {
    expect(list.map((c) => c.name)).toEqual(['Paddy', 'Big Onion', 'Tomato', 'Brinjal']);
  });
  it('scores paddy against the DOA target: under target is 0', () => {
    expect(list[0].kind).toBe('target');
    expect(list[0].risk.score).toBe(0);
  });
  it('scores vegetables against the earlier season; concentration is not measured (storable onion: 0.8 x 0.6 x 0.4 x 100)', () => {
    expect(list[1].kind).toBe('season');
    expect(list[1].risk.score).toBeCloseTo(19.2, 5);
  });
  it('gives no score and no baseline kind when the earlier season lacks the crop', () => {
    expect(list[3].baselineHa).toBeNull();
    expect(list[3].kind).toBeNull();
    expect(list[3].risk.score).toBeNull();
  });
  it('handles missing data', () => {
    expect(cropRiskList({ paddy: null, veg: null, vegBaseline: null })).toEqual([]);
    expect(cropRiskList({ paddy: { currentHa: 100, targetHa: null }, veg: null, vegBaseline: null })[0].risk.score).toBeNull();
  });
});

describe('cropRiskList with DOA vegetable targets', () => {
  const list = cropRiskList({ paddy: null, veg, vegBaseline, vegTargets: [{ crop: 'big onion', targetHa: 1200, extentHa: 1400 }, { crop: 'Tomato', targetHa: 0, extentHa: 300 }] });
  it('uses the target where one exists, even when last season also exists', () => {
    expect(list[0].kind).toBe('target');
    expect(list[0].baselineHa).toBe(1200);
  });
  it('ignores a zero target and falls back to last season', () => {
    expect(list[1].kind).toBe('season');
    expect(list[1].baselineHa).toBe(400);
  });
});


describe('buildCropOptions', () => {
  const risks = cropRiskList({ paddy: { currentHa: 100, targetHa: 120 }, veg, vegBaseline: null, vegTargets: null });
  const catalog = [{ id: 1, name: 'Paddy', group: 'Cereals' }, { id: 4, name: 'Big Onion', group: 'OFC' }, { id: 77, name: 'Leeks', group: 'Up Country Vegetables' }];
  const opts = buildCropOptions({ risks, catalog });
  it('keeps season crops first, with their risk, and adds the rest of the master list', () => {
    expect(opts.slice(0, 4).map((o) => o.name)).toEqual(['Paddy', 'Big Onion', 'Tomato', 'Brinjal']);
    expect(opts.every((o) => o.numericId !== undefined)).toBe(true);
    expect(opts.at(-1)).toMatchObject({ id: 'c:77', name: 'Leeks', hasSeason: false, numericId: 77, group: 'Up Country Vegetables' });
    expect(opts.at(-1).risk.score).toBeNull();
  });
  it('does not list a crop twice, and takes the group from the master list', () => {
    expect(opts.filter((o) => o.name === 'Big Onion')).toHaveLength(1);
    expect(opts.find((o) => o.id === 'paddy').group).toBe('Cereals');
    expect(opts.find((o) => o.name === 'Big Onion').numericId).toBe(4);
  });
  it('always offers paddy, even before season data or the crop list arrive', () => {
    const bare = buildCropOptions({ risks: [], catalog: null });
    expect(bare).toHaveLength(1);
    expect(bare[0]).toMatchObject({ id: 'paddy', numericId: 1, hasSeason: false });
  });
});
