import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE, CACHE_TTL_MS } from '../api/config';
import { isFresh, readCache, writeCache } from '../api/cache';

// Deduplicate concurrent fetches (e.g. React StrictMode double-mount in dev)
// so we do not make redundant requests against DOA API rate limits.
const inFlight = new Map();

export function sanitizeUrl(path) {
  if (!path) return '';
  const full = /^https?:/.test(path) ? path : `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
  return new URL(full, window.location.origin).toString();
}

export function fetchNormalized(cleanUrl, normalize, { force = false } = {}) {
  if (!force && inFlight.has(cleanUrl)) return inFlight.get(cleanUrl);

  const promise = (async () => {
    const headers = { Accept: 'application/json' };
    if (force) headers['Cache-Control'] = 'no-cache'; // honoured by server/proxy.js, harmless elsewhere
    const res = await fetch(cleanUrl, { headers });
    if (!res.ok) {
      if (res.status === 429) throw new Error('Rate limited (HTTP 429)');
      throw new Error(`HTTP ${res.status}`);
    }
    const ct = res.headers.get('content-type') || '';
    let json;
    try {
      json = await res.json();
    } catch {
      throw new Error(ct.includes('html') ? 'Received HTML instead of JSON' : 'Invalid JSON response');
    }
    const data = normalize(json);
    if (!data) throw new Error('Unexpected response shape');
    return data;
  })().finally(() => {
    inFlight.delete(cleanUrl);
  });

  inFlight.set(cleanUrl, promise);
  return promise;
}

/**
 * Fetch + persistent cache (memory + localStorage, stale-while-revalidate).
 * Returns { data, source: 'live' | 'cached' | 'unavailable' | null, loading, refreshing, error, fetchedAt, configured, refresh }.
 *
 * - Fresh cache hit (< CACHE_TTL_MS): served immediately with no network call.
 * - Stale cache hit: served immediately while refreshing in the background; if
 *   revalidation fails, the latest cached data stays visible.
 * - No cache & fetch fails/unconfigured: returns `data: null` (no sample data).
 */
export function useApi(key, { path, normalize }) {
  const cleanUrl = sanitizeUrl(path);
  const canFetch = Boolean(path);
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;

  const [state, setState] = useState(() => {
    const hit = readCache(key, cleanUrl || undefined);
    if (hit) {
      const fresh = isFresh(hit, CACHE_TTL_MS);
      return {
        data: hit.data,
        source: fresh ? 'live' : 'cached',
        loading: false,
        refreshing: false,
        error: null,
        fetchedAt: hit.fetchedAt,
        configured: Boolean(path),
      };
    }
    return {
      data: null,
      source: null,
      loading: canFetch,
      refreshing: false,
      error: null,
      fetchedAt: null,
      configured: Boolean(path),
    };
  });

  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const runFetch = useCallback(
    async ({ force = false } = {}) => {
      const hit = readCache(key, cleanUrl || undefined);

      if (!path) {
        if (aliveRef.current) {
          setState({
            data: hit?.data ?? null,
            source: hit ? 'cached' : 'unavailable',
            loading: false,
            refreshing: false,
            error: 'Endpoint not configured',
            fetchedAt: hit?.fetchedAt ?? null,
            configured: false,
          });
        }
        return;
      }

      if (!force && isFresh(hit, CACHE_TTL_MS)) {
        if (aliveRef.current) {
          setState({
            data: hit.data,
            source: 'live',
            loading: false,
            refreshing: false,
            error: null,
            fetchedAt: hit.fetchedAt,
            configured: true,
          });
        }
        return;
      }

      if (aliveRef.current) {
        setState((prev) => ({
          data: hit?.data ?? prev.data,
          source: hit ? 'cached' : prev.source,
          loading: !hit && !prev.data,
          refreshing: Boolean(hit || prev.data),
          error: null,
          fetchedAt: hit?.fetchedAt ?? prev.fetchedAt,
          configured: true,
        }));
      }

      try {
        const data = await fetchNormalized(cleanUrl, (json) => normalizeRef.current(json), { force });
        const entry = writeCache(key, data, cleanUrl);
        if (aliveRef.current) {
          setState({
            data: entry.data,
            source: 'live',
            loading: false,
            refreshing: false,
            error: null,
            fetchedAt: entry.fetchedAt,
            configured: true,
          });
        }
      } catch (err) {
        if (aliveRef.current) {
          setState((prev) => {
            const fallbackEntry = hit ?? (prev.data ? { data: prev.data, fetchedAt: prev.fetchedAt } : null);
            return {
              data: fallbackEntry?.data ?? null,
              source: fallbackEntry ? 'cached' : 'unavailable',
              loading: false,
              refreshing: false,
              error: err.message || 'Request failed',
              fetchedAt: fallbackEntry?.fetchedAt ?? null,
              configured: true,
            };
          });
        }
      }
    },
    [key, path, cleanUrl, canFetch],
  );

  useEffect(() => {
    runFetch({ force: false });
  }, [runFetch]);

  const refresh = useCallback(() => runFetch({ force: true }), [runFetch]);

  return { ...state, refresh };
}
