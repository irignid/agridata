import { findCropId } from '../api/derive';
import { cropSlug, glutRisk, perishabilityFor } from './glutRisk';

/**
 * National crop list for the risk card: paddy first, then vegetables by area.
 * - Paddy's baseline is the DOA's own seasonal target (`kind: 'target'`).
 * - A vegetable's baseline is the DOA's target when the crop-extent endpoint lists one (`kind: 'target'`), otherwise its area
 *   in an earlier season (`kind: 'season'`), when that season has the crop.
 * The vegetable endpoint has no district split, so concentration cannot be measured here: it counts as 0 and
 * scores top out at 60 (the perishability share of the blend).
 */
export function cropRiskList({ paddy, veg, vegBaseline, vegTargets }) {
  const make = (id, name, currentHa, baselineHa, kind) => {
    const tag = perishabilityFor(name);
    const baseline = Number.isFinite(baselineHa) ? baselineHa : null;
    return {
      id,
      name,
      currentHa,
      baselineHa: baseline,
      kind: baseline === null ? null : kind,
      tag,
      risk: glutRisk({ targetHa: baseline, currentHa, perishability: tag.perishability }),
    };
  };

  const out = [];
  if (paddy && Number.isFinite(paddy.currentHa)) out.push(make('paddy', 'Paddy', paddy.currentHa, paddy.targetHa, 'target'));

  const before = new Map((vegBaseline?.national ?? []).map((r) => [cropSlug(r.crop), r.ha]));
  const targets = new Map((vegTargets ?? []).filter((t) => t.targetHa > 0).map((t) => [cropSlug(t.crop), t.targetHa]));
  for (const { crop, ha } of veg?.national ?? []) {
    if (!Number.isFinite(ha)) continue;
    const slug = cropSlug(crop);
    // The DOA's own target wins; otherwise fall back to the earlier season's area.
    out.push(targets.has(slug) ? make(`veg:${slug}`, crop, ha, targets.get(slug), 'target') : make(`veg:${slug}`, crop, ha, before.get(slug), 'season'));
  }
  return out;
}

const NO_RISK = glutRisk({ targetHa: null, currentHa: 0, perishability: 'moderate' });

/**
 * Everything the crop picker can offer: the crops with season figures (`risks`, each with a risk score), then every
 * other crop in the DOA master list. Those only have yearly district history, so they carry no baseline or score.
 * Paddy is always present.
 */
export function buildCropOptions({ risks, catalog }) {
  const list = catalog ?? [];
  const bySlug = new Map(list.map((c) => [cropSlug(c.name), c]));
  const options = risks.map((r) => ({
    ...r,
    hasSeason: true,
    numericId: findCropId(r.name, list),
    group: bySlug.get(cropSlug(r.name))?.group ?? (r.id === 'paddy' ? 'Paddy' : 'Vegetables'),
  }));
  if (!options.some((o) => o.id === 'paddy')) {
    options.unshift({
      id: 'paddy', name: 'Paddy', hasSeason: false, numericId: 1, group: 'Paddy',
      currentHa: null, baselineHa: null, kind: null, tag: perishabilityFor('Paddy'), risk: NO_RISK,
    });
  }
  const taken = new Set(options.map((o) => cropSlug(o.name)));
  for (const c of list) {
    const slug = cropSlug(c.name);
    if (taken.has(slug)) continue;
    taken.add(slug);
    options.push({
      id: `c:${c.id}`, name: c.name, hasSeason: false, numericId: c.id, group: c.group || 'Other',
      currentHa: null, baselineHa: null, kind: null, tag: perishabilityFor(c.name), risk: NO_RISK,
    });
  }
  return options;
}
