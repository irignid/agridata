# Sri Lanka AgriData

Interactive 3D map of Sri Lankan agricultural data from the Department of Agriculture (DOA) Cropix API gateway.
React + Vite + Tailwind CSS + Framer Motion + Three.js. No backend required.

**Data source: Department of Agriculture, Sri Lanka**

Check out at https://agridata-sri-lanka.netlify.app/.

Click a district to open its stats panel. Districts are extruded and colour-coded by **area sown** or **average yield** (toggle at the top-left of the map).

## Features

- **Dashboard:** crop picker, season figures and targets, glut risk, national history, crop photos from the DOA crop list.
- **What should I plant?** Crops planted below their DOA target (or last season), with glut risk, storability and wholesale price.
- **District weather:** open it from a district card. Seven-day forecast, a time wheel for today, and nearby districts.
- English, Sinhala and Tamil.

## Quick start

```bash
npm install
cp .env.example .env     # optional: only to override the season, year or endpoints
npm run dev
```

`npm run build` works with zero env vars. No sample data is bundled; the app persists the latest successfully fetched API responses and district boundaries in `localStorage`.

## Caching

- **API responses** are cached in memory and `localStorage` (`agridata:cache:*`) with a configurable TTL (`VITE_CACHE_TTL_MS`, default `15` minutes).
  - Fresh cache hits are served immediately without making a network request.
  - Stale cache hits display immediately while revalidating in the background; if a refresh fails (offline, CORS, HTTP 429/5xx), the latest cached data remains visible with a `Cached data` badge and tooltip timestamp.
  - Duplicate concurrent requests (e.g. React `StrictMode`) are deduplicated in flight.
  - Use the refresh button next to the header status badge to force a fresh fetch into the cache.
- **District boundaries** are cached in `localStorage` for 7 days and keep the last downloaded real GeoJSON if the boundary servers are unreachable.
- **Express proxy (`server/proxy.js`)** also keeps a bounded in-memory cache of the latest 2xx responses (default 15 min TTL, stale-on-error fallback, `X-Cache` header).

## Environment variables

None are required. No API key is read in the browser: public Cropix endpoints need none, and any `VITE_*` value is bundled into the public JavaScript. A key for Registered APIs belongs only in the Express proxy (`DOA_API_KEY`).

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE` | Where calls go. `/doa` is forwarded to `https://data.doa.gov.lk` by the Vite proxy (dev and preview) and the Netlify rewrite. Use a full URL for the Express proxy. | `/doa` |
| `VITE_SEASON_ID` | Season the data endpoints are pinned to (ids from `/geo-data/agriculture-seasons/all-seasons`). | `7` (25/26 Maha) |
| `VITE_DATA_YEAR` | Year for the district endpoint. | `2025` |
| `VITE_CACHE_TTL_MS` | Cache freshness TTL in milliseconds. | `900000` (15 min) |
| `VITE_EP_PADDY_DISTRICTS`, `VITE_EP_SEASON`, `VITE_EP_VEGETABLES`, `VITE_EP_SEASONS` | Endpoint path overrides. | built from the season and year |

## Cropix endpoints

The app targets `https://data.doa.gov.lk` (via proxy for CORS) and normalizes Cropix's `payload`/`payloadDto` envelopes, `mahaTotal`+`yalaTotal` district rows, `totalExtent`/`totalTarget` summaries, and single-key crop extent rows:

| Purpose | Constant | Default Cropix endpoint |
| --- | --- | --- |
| District cultivation (map + panel) | `paddyDistricts` | `/cropix/api/v1/historical-district-crop-cultivations/district-comparison-cultivation-per-year/cropId/1/year/2025` |
| Season status (KPI) | `season` | `/cropix/api/v1/crop-look/dashboard/approved/category/1/crop/1/season/7` (or `/cropix/api/v1/geo-data/agriculture-seasons/all-seasons`) |
| Crop/vegetable distribution (KPI) | `vegetables` | `/cropix/api/v1/crop-look/bi-week-reporting/approved/crop-cultivation-extent/category-type/LOW_COUNTRY_VEGETABLES/season/7` (also `UP_COUNTRY_VEGETABLES`) |

If live JSON field names differ, adjust the alias lists in `src/api/normalize.js`.

## Other data sources

| Data                      | Source                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Crop list and photos      | DOA Cropix `/cropix/api/v1/crop-details/crops` (photo links are signed and expire)                                       |
| National history per crop | DOA Cropix `/cropix/api/v1/historical/crop-cultivations/cropId/{id}`                                                     |
| Wholesale prices          | HARTI data via [GoviSaviya](https://govisaviya.lk) (no published terms found) `govisaviya.lk/api/prices/market/{market}` |
| Weather                   | [Open-Meteo](https://open-meteo.com/), CC BY 4.0, free for non-commercial use                                            |

## Limitations

- District totals look over-counted against national figures. Use them to compare districts, not as exact hectares.
- District data was only available for 2025.
- Prices are wholesale, not retail.
- "What should I plant?" shows a national production gap. It is not proof of demand and ignores soil and water.
- Sinhala(partly) and Tamil text has not been reviewed by a native speaker.
- Some crops have no photo or no figures.

## District boundaries

Fetched at runtime (no key) and cached for 7 days: UNDP's ArcGIS layer `SriLanka_districts_20251207`, then geoBoundaries LKA ADM2 as a second source. If both are unreachable and no cached copy exists, a coarse blob-per-district outline is drawn. See `src/data/geo.js`.

Credits: UNDP (licence: [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/)); geoBoundaries, with OpenStreetMap and Wambacher, ODbL 1.0 (confirm in the boundary metadata).

## CORS

The gateway sends no CORS headers, so calls go through a same-origin `/doa` path:

- **Dev and preview:** automatic (`vite.config.js` proxies `/doa`).
- **Netlify:** automatic (the `/doa/*` rewrite in `netlify.toml`, placed before the SPA fallback).
- **Express proxy (optional):** `cd server && npm install && DOA_API_KEY=... node proxy.js`, then set `VITE_API_BASE=http://localhost:8787`. It keeps a server-side cache, times out upstream calls after 10 s, and injects a key server-side if you have one.

## Tests and checks

```bash
npm test          # vitest: normalizers (real responses), season logic, KPI labels, glut-risk score, components
npm run build
node scripts/probe.mjs --list scripts/survey3.txt    # call endpoints directly and print their real shape
```

`scripts/probe.mjs` takes exact paths (see its header for options such as `--fields`, `--out`, `--list`). It pauses between requests.

## Planting glut risk (`src/risk/`)

A 0-100 score per crop: the gap over a baseline, amplified by how perishable the crop is and how concentrated planting is in a few districts. All weights and crop tags live in `src/risk/config.js` and are **author assumptions, not DOA data**. Each tag states the marketed form it assumes (the API does not separate fresh from dried). The module is tested and shown in the UI.

## Structure

```
src/
  components/  Header, KPICard, Map (lazy wrapper, legend, toggle), MapScene (Three.js), DistrictPanel
  hooks/       useApi (SWR fetch + cache + dedupe), useDistrict, useGeo
  data/        districts.js (25 districts, name matching), geo.js (cached boundary loader)
  api/         cache, config, normalize, derive (KPIs, season logic)
  risk/        glut-risk score and crop tags (assumptions in config.js)
server/        optional Express proxy with response caching
scripts/       probe.mjs and endpoint survey lists
```
