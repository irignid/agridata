import { describe, expect, it } from 'vitest';
import { candidateSlugs, daysOld, defaultEntry, findPrices, itemSlug, matchItems } from './prices';
import { cropSlug } from '../risk/glutRisk';

const item = (name, date = '2026-12-22', price = 100) => ({ item: name, category: '', unit: 'kg', date, min: price - 10, max: price + 10, price, previous: NaN, changePct: NaN, series: [] });
const names = (list) => list.map((i) => i.item);

describe('item slugs', () => {
  it('drop the bracketed note and ignore case and punctuation', () => {
    expect(itemSlug("Cabbage (N'Eliya)")).toBe(cropSlug('Cabbage'));
    expect(itemSlug('Potato (Nuwaraeliya)')).toBe(cropSlug('Potato'));
    expect(itemSlug('Big-onion Local')).toBe(cropSlug('Big onion local'));
  });
});

describe('matching a crop to price items', () => {
  const all = [item('Brinjals'), item("Cabbage (N'Eliya)"), item('Cabbage (Kandy)'), item('Beans'), item('Long Beans'), item('Big-onion Local'), item('Red-onion Local'),
    item('Ladies Fingers'), item('Potato (Nuwaraeliya)'), item('Potato (Welimada)'), item('Sweet Potato'), item('Green Chillies'), item('Tomatoes'), item('Carrot')];

  it('allows plurals, and variants that continue the crop name', () => {
    expect(names(matchItems('Brinjal', all))).toEqual(['Brinjals']);
    expect(names(matchItems('Bean', all))).toEqual(['Beans']);
    expect(names(matchItems('Tomato', all))).toEqual(['Tomatoes']);
    expect(names(matchItems('Big Onion', all))).toEqual(['Big-onion Local']);
  });
  it('finds every variant of a crop listed under one name', () => {
    expect(names(matchItems('Cabbage', all))).toEqual(["Cabbage (N'Eliya)", 'Cabbage (Kandy)']);
    expect(names(matchItems('Potato', all))).toEqual(['Potato (Nuwaraeliya)', 'Potato (Welimada)']);
  });
  it('knows the trade names for okra and green chilli', () => {
    expect(names(matchItems('Okra', all))).toEqual(['Ladies Fingers']);
    expect(names(matchItems('Ladies Fingers', all))).toEqual(['Ladies Fingers']);
    expect(names(matchItems('Green Chilli', all))).toEqual(['Green Chillies']);
  });
  it('does not match a different crop that merely contains the name', () => {
    expect(names(matchItems('Beans', all))).toEqual(['Beans']); // not Long Beans
    expect(names(matchItems('Potato', all))).not.toContain('Sweet Potato');
    expect(names(matchItems('Onion', all))).toEqual([]);
    expect(names(matchItems('Red Onion', all))).toEqual(['Red-onion Local']);
  });
  it('does not guess for an ambiguous crop: plain "Chilli" is not green chilli', () => {
    expect(matchItems('Chilli', all)).toEqual([]);
  });
  it('matches nothing for a crop that is not priced, or an empty name', () => {
    expect(matchItems('Dragon Fruit', all)).toEqual([]);
    expect(matchItems('', all)).toEqual([]);
    expect(candidateSlugs('')).toEqual([]);
    expect(matchItems('Carrot', null)).toEqual([]);
  });
});

describe('findPrices', () => {
  const markets = [{ id: 'peliyagoda' }, { id: 'kandy' }, { id: 'nuwaraeliya' }, { id: 'meegoda' }];
  const data = {
    peliyagoda: { active: true, latestDate: '2026-12-22', items: [item('Carrot', '2026-12-22', 300)] },
    kandy: { active: true, latestDate: '2026-12-21', items: [item('Beans')] },
    nuwaraeliya: { active: true, latestDate: '2026-12-23', items: [item("Cabbage (N'Eliya)", '2026-12-21', 90), item('Cabbage (Kandy)', '2026-12-23', 95), item('Carrot', '2026-12-23', 280)] },
    meegoda: null, // not loaded yet
  };
  it('lists the markets that carry the crop, in market order, skipping those without it or not loaded', () => {
    expect(findPrices('Carrot', data, markets).map((e) => e.marketId)).toEqual(['peliyagoda', 'nuwaraeliya']);
    expect(findPrices('Dragon Fruit', data, markets)).toEqual([]);
    expect(findPrices('Carrot', null, markets)).toEqual([]);
  });
  it('takes the newest-dated variant within a market', () => {
    const [entry] = findPrices('Cabbage', data, markets);
    expect(entry.item.item).toBe('Cabbage (Kandy)');
    expect(entry.latestDate).toBe('2026-12-23');
  });
  it('defaults to the market with the newest prices, the first one on a tie', () => {
    expect(defaultEntry(findPrices('Carrot', data, markets)).marketId).toBe('nuwaraeliya');
    const tie = [{ marketId: 'a', latestDate: '2026-12-22' }, { marketId: 'b', latestDate: '2026-12-22' }];
    expect(defaultEntry(tie).marketId).toBe('a');
    expect(defaultEntry([])).toBeNull();
  });
});

describe('daysOld', () => {
  const now = Date.parse('2026-12-28T10:00:00Z');
  it('counts whole days, never negative, and tolerates a bad date', () => {
    expect(daysOld('2026-12-22', now)).toBe(6);
    expect(daysOld('2026-12-28', now)).toBe(0);
    expect(daysOld('2027-01-05', now)).toBe(0);
    expect(daysOld('garbage', now)).toBe(0);
  });
});

describe('the real Peliyagoda item list', () => {
  // Names exactly as the market listed them on 22 Dec 2026.
  const real = ['Ambul', 'Anamalu', 'Ash Plantains', 'Avocado', "B'Onion Imported", 'Beans', 'Beet root', 'Beet root (N Eliya)', 'Bitter Gourd', 'Brinjals',
    'Cabbage (Kandy)', 'Capsicum', 'Carrot', 'Cucumber', 'Eggplant', 'Green Chillies', 'Knolkhol', 'Kolikuttu', 'Ladies Fingers', 'Leeks', 'Lime', 'Long Beans', 'Luffa',
    'Mango Karathakol', 'Manioc', 'Orange', 'Papaya', 'Pineapple Large', 'Pineapple Medium', 'Pineapple Small', 'Potato (Nuwaraeliya)', 'Potato(Imported)', 'Pumpkin',
    'Raddish', 'Seeni', 'Snake Gourd', 'Sweet Potatoe', 'Tomato', 'Woodapple'].map((n) => item(n));
  const found = (crop) => names(matchItems(crop, real));

  it('prices the crops the market lists under the same name', () => {
    for (const crop of ['Beans', 'Carrot', 'Cucumber', 'Leeks', 'Lime', 'Pumpkin', 'Tomato', 'Capsicum', 'Avocado', 'Orange', 'Bitter Gourd', 'Snake Gourd']) {
      expect(found(crop), crop).toEqual([crop]);
    }
    expect(found('Brinjal')).toEqual(['Brinjals']);
    expect(found('Ash Plantain')).toEqual(['Ash Plantains']);
    expect(found('Long Bean')).toEqual(['Long Beans']);
  });
  it('knows the trade names and spellings it uses', () => {
    expect(found('Okra')).toEqual(['Ladies Fingers']);
    expect(found('Beetroot')).toEqual(['Beet root', 'Beet root (N Eliya)']);
    expect(found('Knol Khol')).toEqual(['Knolkhol']);
    expect(found('Cassava')).toEqual(['Manioc']);
    expect(found('Radish')).toEqual(['Raddish']);
    expect(found('Sweet Potato')).toEqual(['Sweet Potatoe']);
    expect(found('Wood Apple')).toEqual(['Woodapple']);
    expect(found('Papaw')).toEqual(['Papaya']);
    expect(found('Green Chilli')).toEqual(['Green Chillies']);
  });
  it('finds every size or variant of a crop listed with a suffix', () => {
    expect(found('Pineapple')).toEqual(['Pineapple Large', 'Pineapple Medium', 'Pineapple Small']);
    expect(found('Mango')).toEqual(['Mango Karathakol']);
    expect(found('Potato')).toEqual(['Potato (Nuwaraeliya)', 'Potato(Imported)']);
  });
  it('keeps look-alikes apart', () => {
    expect(found('Brinjal')).not.toContain('Eggplant'); // a separately listed product
    expect(found('Beans')).not.toContain('Long Beans');
    expect(found('Potato')).not.toContain('Sweet Potatoe');
    expect(found('Banana')).toEqual([]); // listed only by variety (Ambul, Seeni, ...): not guessed
  });
  it('matches big onion to the imported listing, which is the only one there', () => {
    expect(found('Big Onion')).toEqual(["B'Onion Imported"]);
  });
});

describe('local listings win over imported ones', () => {
  const markets = [{ id: 'a' }];
  const mk = (items) => ({ a: { active: true, latestDate: '2026-12-23', items } });
  it('even when the imported price is newer', () => {
    const [e] = findPrices('Potato', mk([item('Potato (Nuwaraeliya)', '2026-12-22', 415), item('Potato(Imported)', '2026-12-23', 305)]), markets);
    expect(e.item.item).toBe('Potato (Nuwaraeliya)');
  });
  it('but an imported listing is used when it is all there is', () => {
    const [e] = findPrices('Big Onion', mk([item("B'Onion Imported", '2026-12-22', 160)]), markets);
    expect(e.item.item).toBe("B'Onion Imported");
  });
});
