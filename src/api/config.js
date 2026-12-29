const env = import.meta.env;

// '/doa' is forwarded to https://data.doa.gov.lk by the Vite dev/preview proxy (vite.config.js) and by the
// Netlify rewrite (netlify.toml). That also avoids the gateway's missing CORS headers. Public Cropix endpoints
// need no key, and the browser never reads one: anything in a VITE_* variable is bundled into the public JS.
// (A key for Registered APIs belongs only in server/proxy.js, as DOA_API_KEY.)
export const API_BASE = (env.VITE_API_BASE || '/doa').replace(/\/+$/, '');

const rawTtl = Number(env.VITE_CACHE_TTL_MS);
export const CACHE_TTL_MS = Number.isFinite(rawTtl) && rawTtl > 0 ? rawTtl : 15 * 60 * 1000;

const digits = (v, fallback) => (/^\d+$/.test(String(v ?? '')) ? String(v) : fallback);

// One place to move the app to newer data. Season ids come from /geo-data/agriculture-seasons/all-seasons
// (7 = 25/26 Maha). DATA_YEAR is the year the district endpoint returns data for (2025 was the latest seen).
export const SEASON_ID = digits(env.VITE_SEASON_ID, '7');
export const DATA_YEAR = digits(env.VITE_DATA_YEAR, '2025');

/** Vegetable extents per crop for one season and category. Also used for the previous-season baseline. */
export const vegetablesPath = (seasonId, type = 'LOW_COUNTRY_VEGETABLES') =>
  `/cropix/api/v1/crop-look/bi-week-reporting/approved/crop-cultivation-extent/category-type/${type}/season/${seasonId}`;

// Season-level vegetable data is published per category (low-country, up-country, ...). Carrot and leeks are up-country
// crops, so the second category matters. Names follow the one confirmed value; scripts/survey7.txt checks the guess.
const cats = (env.VITE_VEG_CATEGORIES || 'LOW_COUNTRY_VEGETABLES,UP_COUNTRY_VEGETABLES').split(',').map((s) => s.trim());
export const VEG_CATEGORIES = [cats[0] || '', cats[1] || ''];

/** National yearly history for one crop: rows per year and season, with monthly figures (the only multi-year public source). */
export const historicalPath = (cropId) => `/cropix/api/v1/historical/crop-cultivations/cropId/${cropId}`;

/** How many calendar years the history chart offers, newest first from DATA_YEAR. */
export const HISTORY_YEARS = 8;
export const historyYears = (latest = DATA_YEAR, n = HISTORY_YEARS) => Array.from({ length: n }, (_, i) => String(Number(latest) - i));

/** Per-district Maha + Yala totals for one crop in one year (the endpoint the paddy map already uses). */
export const districtCropPath = (cropId, year) =>
  `/cropix/api/v1/historical-district-crop-cultivations/district-comparison-cultivation-per-year/cropId/${cropId}/year/${year}`;

/** The DOA's own per-crop target and cultivated extent for one season (public; vegetables only list the crops with targets). */
export const cropExtentsPath = (seasonId, type = 'LOW_COUNTRY_VEGETABLES') =>
  `/cropix/api/v1/crop-look/bi-week-damage-extents/approved/crop-extent/category-type/${type}/season/${seasonId}`;

// Verified public Cropix endpoints (override any of these in .env).
export const ENDPOINTS = {
  paddyDistricts: env.VITE_EP_PADDY_DISTRICTS || districtCropPath(1, DATA_YEAR),
  season: env.VITE_EP_SEASON || `/cropix/api/v1/crop-look/dashboard/approved/category/1/crop/1/season/${SEASON_ID}`,
  // Crop master list: only fetched once a non-paddy crop is picked, to find its numeric id.
  // The list is paginated (10 per page by default, 106 crops), so ask for one large page.
  crops: env.VITE_EP_CROPS || '/cropix/api/v1/crop-details/crops?page=0&size=500',
  vegetables: env.VITE_EP_VEGETABLES || vegetablesPath(SEASON_ID),
  seasons: env.VITE_EP_SEASONS || '/cropix/api/v1/geo-data/agriculture-seasons/all-seasons',
};

/**
 * HARTI wholesale prices through GoviSaviya (a public JSON API used by other open projects; no documented terms, so
 * credit the source). Called through the same-origin `/govi` proxy. `primary` markets load first; the rest on request.
 */
export const priceMarketPath = (apiName) => `/govi/api/prices/market/${apiName}`;
export const PRICE_MARKETS = [
  { id: 'peliyagoda', api: 'Peliyagoda', primary: true },
  { id: 'kandy', api: 'Kandy', primary: true },
  { id: 'nuwaraeliya', api: 'Nuwaraeliya', primary: true },
  { id: 'meegoda', api: 'Meegoda' },
  { id: 'thambuttegama', api: 'Thambuththegama' },
  { id: 'bandarawela', api: 'Bandarawela' },
  { id: 'veyangoda', api: 'Veyangoda' },
  { id: 'keppetipola', api: 'Keppetipola' },
  { id: 'norochcholai', api: 'Norochchole' },
];
