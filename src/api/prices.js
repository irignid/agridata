import { cropSlug } from '../risk/glutRisk';

// Market price items are named the way traders list them ("Brinjals", "Cabbage (N'Eliya)", "Big-onion Local"), so a
// crop is matched on its slug with the bracketed note dropped, allowing plurals, a few trade names, and variants that
// continue the crop name ("big-onion-local"). Whatever matched is shown with its listed name, so nothing is hidden.
const stripNote = (s) => String(s).replace(/\(.*?\)/g, ' ');
export const itemSlug = (item) => cropSlug(stripNote(item));

// App crop slug -> extra slugs its price item may carry (trade names and spellings seen in the real market lists).
const ALIASES = {
  okra: ['ladies-fingers', 'ladies-finger'],
  'ladies-fingers': ['ladies-fingers'],
  'ladies-finger': ['ladies-fingers'],
  'green-chilli': ['green-chillies'],
  potato: ['potato', 'potatoes'],
  'big-onion': ['b-onion', 'bonion'], // listed as "B'Onion Imported"
  beetroot: ['beet-root'],
  beet: ['beet-root'],
  'knol-khol': ['knolkhol'],
  knolkhol: ['knolkhol'],
  cassava: ['manioc'],
  papaw: ['papaya'],
  pawpaw: ['papaya'],
  radish: ['raddish'],
  'sweet-potato': ['sweet-potatoe'],
  'wood-apple': ['woodapple'],
};

export function candidateSlugs(cropName) {
  const base = cropSlug(cropName);
  if (!base) return [];
  return [...new Set([base, `${base}s`, `${base}es`, base.replace(/s$/, ''), ...(ALIASES[base] ?? [])])];
}

/** The price items in one market that are this crop (a crop can have variants: "Cabbage (N'Eliya)", "Cabbage (Kandy)"). */
export function matchItems(cropName, items) {
  const wanted = candidateSlugs(cropName);
  return (items ?? []).filter((it) => {
    const s = itemSlug(it.item);
    return wanted.some((w) => s === w || s.startsWith(`${w}-`));
  });
}

/**
 * Where is this crop priced? One entry per market that lists it, in `markets` order:
 * { marketId, latestDate, active, item } (the newest-dated matching item; the first one if they tie).
 * `data` maps marketId -> normalized market prices (or null while not loaded).
 */
export function findPrices(cropName, data, markets) {
  const out = [];
  for (const m of markets) {
    const d = data?.[m.id];
    if (!d) continue;
    const found = matchItems(cropName, d.items);
    if (!found.length) continue;
    // Prefer the local listing: an imported one is only used when it is all the market lists (it is labelled on the card).
    const local = found.filter((it) => !/import/i.test(it.item));
    const pool = local.length ? local : found;
    const item = pool.reduce((best, it) => (String(it.date) > String(best.date) ? it : best), pool[0]);
    out.push({ marketId: m.id, latestDate: item.date ?? d.latestDate, active: d.active, item });
  }
  return out;
}

/** The entry with the newest prices; markets listed earlier win a tie. */
export function defaultEntry(entries) {
  return entries.reduce((best, e) => (!best || String(e.latestDate) > String(best.latestDate) ? e : best), null);
}

/** Whole days between an ISO date and `now` (ms). */
export function daysOld(iso, now = Date.now()) {
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 86400000)) : 0;
}
