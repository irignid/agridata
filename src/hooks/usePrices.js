import { useCallback, useEffect, useState } from 'react';
import { CACHE_TTL_MS, PRICE_MARKETS, priceMarketPath } from '../api/config';
import { clearCache, isFresh, readCache, writeCache } from '../api/cache';
import { normalizeMarketPrices } from '../api/normalize';
import { fetchNormalized, sanitizeUrl } from './useApi';

const MAX_PARALLEL = 2; // a small public service: be gentle
const START_DELAY_MS = 1000; // let the main data load first
const keyOf = (m) => `gv:${m.api}`;
const urlOf = (m) => sanitizeUrl(new URL(priceMarketPath(m.api), window.location.origin).toString());

/**
 * Wholesale prices per market. The `primary` markets load after a short delay; `loadAll()` adds the rest. Each market
 * is cached like any other request. Returns { cells: { [marketId]: { status: 'loading' | 'ready' | 'error', data,
 * fetchedAt, error } }, all, loadAll, refresh }.
 */
export function usePrices() {
  const [cells, setCells] = useState({});
  const [all, setAll] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const patch = (id, cell) => !cancelled && setCells((prev) => ({ ...prev, [id]: { ...prev[id], ...cell } }));
    const queue = [];
    const initial = {};
    for (const m of PRICE_MARKETS.filter((x) => all || x.primary)) {
      const hit = readCache(keyOf(m), urlOf(m));
      initial[m.id] = hit ? { status: 'ready', data: hit.data, fetchedAt: hit.fetchedAt } : { status: 'loading' };
      if (!isFresh(hit, CACHE_TTL_MS)) queue.push({ m, hit });
    }
    setCells((prev) => ({ ...prev, ...initial }));

    const worker = async () => {
      while (!cancelled && queue.length) {
        const { m, hit } = queue.shift();
        try {
          const data = await fetchNormalized(urlOf(m), normalizeMarketPrices);
          const entry = writeCache(keyOf(m), data, urlOf(m));
          patch(m.id, { status: 'ready', data: entry.data, fetchedAt: entry.fetchedAt, error: null });
        } catch (err) {
          // Keep older cached prices on screen if the refresh fails.
          patch(m.id, hit ? { status: 'ready', error: err.message } : { status: 'error', error: err.message || 'Request failed' });
        }
      }
    };
    const timer = setTimeout(() => {
      for (let i = 0; i < MAX_PARALLEL; i += 1) worker();
    }, queue.length ? START_DELAY_MS : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [all, tick]);

  const loadAll = useCallback(() => setAll(true), []);
  const refresh = useCallback(() => {
    PRICE_MARKETS.forEach((m) => clearCache(keyOf(m)));
    setTick((n) => n + 1);
  }, []);

  return { cells, all, loadAll, refresh };
}
