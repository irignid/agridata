// Optional fallback if the DOA gateway blocks browser requests (CORS).
//   cd server && npm install && DOA_API_KEY=... node proxy.js
// Then build/run the frontend with VITE_API_BASE=http://localhost:8787
// The key stays on the server, so VITE_API_KEY is not needed in that setup.
import express from 'express';

const UPSTREAM = (process.env.DOA_API_BASE || 'https://data.doa.gov.lk').replace(/\/+$/, '');
const KEY = process.env.DOA_API_KEY || '';
const KEY_HEADER = process.env.DOA_API_KEY_HEADER || 'x-api-key';
const KEY_PARAM = process.env.DOA_API_KEY_PARAM || '';
const PORT = process.env.PORT || 8787;
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS) > 0 ? Number(process.env.CACHE_TTL_MS) : 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

const cache = new Map();
const app = express();

function writeCacheEntry(key, entry) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, entry);
  if (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOW_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', `Content-Type, Accept, Cache-Control, ${KEY_HEADER}`);
  res.setHeader('Access-Control-Expose-Headers', 'X-Cache, X-Cache-Fetched-At');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get(['/api/*', '/cropix/*', '/scs/*', '/spmdc/*'], async (req, res) => {
  const cacheKey = req.originalUrl;
  const cached = cache.get(cacheKey);
  const bypass = req.headers['cache-control'] === 'no-cache';

  if (!bypass && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('X-Cache-Fetched-At', new Date(cached.fetchedAt).toISOString());
    return res.status(200).send(cached.body);
  }

  try {
    const url = new URL(UPSTREAM + req.originalUrl);
    const headers = { Accept: 'application/json' };
    if (KEY) {
      if (KEY_PARAM) url.searchParams.set(KEY_PARAM, KEY);
      else headers[KEY_HEADER] = KEY;
    }
    const upstream = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
    const body = Buffer.from(await upstream.arrayBuffer());
    const contentType = upstream.headers.get('content-type') || 'application/json';

    if (upstream.ok) {
      const entry = { body, contentType, fetchedAt: Date.now() };
      writeCacheEntry(cacheKey, entry);
      res.setHeader('X-Cache', 'MISS');
      res.setHeader('X-Cache-Fetched-At', new Date(entry.fetchedAt).toISOString());
      return res.status(upstream.status).setHeader('Content-Type', contentType).send(body);
    }

    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('X-Cache', 'STALE');
      res.setHeader('X-Cache-Fetched-At', new Date(cached.fetchedAt).toISOString());
      return res.status(200).send(cached.body);
    }

    res.status(upstream.status).setHeader('Content-Type', contentType).send(body);
  } catch (err) {
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('X-Cache', 'STALE');
      res.setHeader('X-Cache-Fetched-At', new Date(cached.fetchedAt).toISOString());
      return res.status(200).send(cached.body);
    }
    res.status(502).json({ error: 'Upstream request failed', detail: String(err) });
  }
});

app.listen(PORT, () => console.log(`DOA proxy on http://localhost:${PORT} -> ${UPSTREAM}`));
