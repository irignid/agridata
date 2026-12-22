import { approximateGeo, canonicalName } from './districts';
import { isFresh, readCache, writeCache } from '../api/cache';

// Boundary sources, tried in order. All are public; none needs a key.
// 1. UNDP-hosted ArcGIS layer "SriLanka_districts_20251207" (25 districts, GeoJSON output).
// 2. geoBoundaries LKA ADM2 (simplified). Stored in Git LFS, hence media.githubusercontent.com.
// If both fail and no cached copy exists, an approximate blob-per-district outline is used.
const SOURCES = [
  {
    label: 'UNDP / ArcGIS',
    url:
      'https://geosmarthosting.undp.org/arcgis/rest/services/Hosted/SriLanka_districts_20251207/FeatureServer/0/query' +
      '?where=1%3D1&outFields=adm2_en,adm1_en&outSR=4326&f=geojson&geometryPrecision=3&maxAllowableOffset=0.004',
  },
  {
    label: 'geoBoundaries',
    url: 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/LKA/ADM2/geoBoundaries-LKA-ADM2_simplified.geojson',
  },
];

const GEO_CACHE_KEY = 'geo:districts';
const GEO_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let cached = null;
let inFlight = null;

async function fetchWithTimeout(url, ms = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const looksRight = (json) => {
  if (!json || json.type !== 'FeatureCollection' || !Array.isArray(json.features)) return false;
  const matched = new Set(json.features.map((f) => canonicalName(f.properties)).filter(Boolean));
  return matched.size >= 20; // 25 expected; tolerate a few spelling misses
};

/** Resolves to { geo, source, approximate }. Never rejects. */
export async function loadGeo() {
  if (cached) return cached;

  const stored = readCache(GEO_CACHE_KEY);
  if (stored?.data && looksRight(stored.data.geo) && isFresh(stored, GEO_TTL_MS)) {
    cached = stored.data;
    return cached;
  }

  if (inFlight) return inFlight;

  inFlight = (async () => {
    for (const s of SOURCES) {
      try {
        const geo = await fetchWithTimeout(s.url);
        if (looksRight(geo)) {
          cached = { geo, source: s.label, approximate: false };
          writeCache(GEO_CACHE_KEY, cached);
          return cached;
        }
      } catch {
        /* try next source */
      }
    }
    // Keep the last real cached boundaries before falling back to the coarse outline.
    if (stored?.data && looksRight(stored.data.geo)) {
      cached = stored.data;
      return cached;
    }
    cached = { geo: approximateGeo(), source: 'approximate outline', approximate: true };
    return cached;
  })().finally(() => {
    inFlight = null;
  });

  return inFlight;
}
