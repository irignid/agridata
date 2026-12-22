import { useCallback, useEffect, useRef, useState } from 'react';
import { CACHE_TTL_MS, districtCropPath } from '../api/config';
import { clearCache, isFresh, readCache, writeCache } from '../api/cache';
import { normalizeDistricts } from '../api/normalize';
import { fetchNormalized, sanitizeUrl } from './useApi';

const MAX_PARALLEL = 2; // be gentle with the DOA gateway
const keyOf = (cropId, year) => `cy:${cropId}:${year}`;
// A year in which the crop was not grown comes back empty: keep that as a (cached) fact, not an error.
const normalize = (json) => normalizeDistricts(json) ?? { byDistrict: {}, empty: true };

/**
 * District totals for one crop across several years. `years` is a priority-ordered list: the first entries load
 * first. Each (crop, year) is cached like any other request, so revisiting costs nothing for 15 minutes.
 * Returns { get(year) -> { status: 'loading'|'ready'|'error', data, error, fetchedAt, source } | undefined, refresh }.
 */
export function useYearSeries(cropId, years) {
  const [cells, setCells] = useState({});
  const [tick, setTick] = useState(0);
  const yearsKey = years.join(',');
  const yearsRef = useRef(years);
  yearsRef.current = years;

  useEffect(() => {
    if (!cropId) return undefined;
    let cancelled = false;
    const patch = (key, cell) => !cancelled && setCells((prev) => ({ ...prev, [key]: { ...prev[key], ...cell } }));
    const queue = [];
    const initial = {};

    for (const year of yearsRef.current) {
      const key = keyOf(cropId, year);
      const url = sanitizeUrl(districtCropPath(cropId, year));
      const hit = readCache(key, url);
      if (hit) initial[key] = { status: 'ready', data: hit.data, fetchedAt: hit.fetchedAt, source: isFresh(hit, CACHE_TTL_MS) ? 'live' : 'cached' };
      else initial[key] = { status: 'loading' };
      if (!isFresh(hit, CACHE_TTL_MS)) queue.push({ key, url, hit });
    }
    setCells((prev) => ({ ...prev, ...initial }));

    const worker = async () => {
      while (!cancelled && queue.length) {
        const { key, url, hit } = queue.shift();
        try {
          const data = await fetchNormalized(url, normalize);
          const entry = writeCache(key, data, url);
          patch(key, { status: 'ready', data: entry.data, fetchedAt: entry.fetchedAt, source: 'live', error: null });
        } catch (err) {
          // Keep older cached figures on screen if the refresh fails.
          patch(key, hit ? { status: 'ready', source: 'cached', error: err.message } : { status: 'error', error: err.message || 'Request failed' });
        }
      }
    };
    for (let i = 0; i < MAX_PARALLEL; i += 1) worker();

    return () => {
      cancelled = true;
    };
  }, [cropId, yearsKey, tick]);

  const get = useCallback((year) => (cropId ? cells[keyOf(cropId, year)] : undefined), [cells, cropId]);

  const refresh = useCallback(() => {
    if (!cropId) return;
    yearsRef.current.forEach((y) => clearCache(keyOf(cropId, y)));
    setTick((n) => n + 1);
  }, [cropId]);

  return { get, refresh };
}
