import { useApi } from './useApi';
import { SEASON_ID, cropExtentsPath, vegetablesPath } from '../api/config';
import { normalizeCropExtents, normalizeVegetables } from '../api/normalize';

/**
 * Season figures for one vegetable category: this season's area, the earlier season's area (the risk baseline) and
 * the DOA's own targets. An empty `type` turns all three requests off. Called a fixed number of times per render.
 */
export function useVegCategory(type, baselineSeasonId) {
  const tag = type || '-';
  const veg = useApi(`veg:${tag}`, { path: type ? vegetablesPath(SEASON_ID, type) : '', normalize: normalizeVegetables });
  const base = useApi(`vegBase:${tag}`, {
    path: type && baselineSeasonId ? vegetablesPath(baselineSeasonId, type) : '',
    normalize: normalizeVegetables,
  });
  const targets = useApi(`vegTargets:${tag}`, { path: type ? cropExtentsPath(SEASON_ID, type) : '', normalize: normalizeCropExtents });
  return { veg, base, targets };
}
