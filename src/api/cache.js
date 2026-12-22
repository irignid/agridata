const PREFIX = 'agridata:cache:';
const memory = new Map();

function storageKey(key) {
  return `${PREFIX}${key}`;
}

/**
 * Read latest cached entry `{ data, fetchedAt, url }` from memory or localStorage.
 * If `expectedUrl` is provided, entries cached from a different endpoint are ignored.
 */
export function readCache(key, expectedUrl) {
  let entry = memory.get(key) ?? null;
  if (!entry) {
    try {
      const raw = localStorage.getItem(storageKey(key));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && 'data' in parsed && typeof parsed.fetchedAt === 'number') {
          entry = parsed;
          memory.set(key, entry);
        }
      }
    } catch {
      /* localStorage unavailable or corrupted */
    }
  }
  if (!entry) return null;
  if (expectedUrl && entry.url && entry.url !== expectedUrl) return null;
  return entry;
}

/** Persist the latest fetched value to memory and localStorage. */
export function writeCache(key, data, url) {
  const entry = { data, fetchedAt: Date.now(), ...(url ? { url } : {}) };
  memory.set(key, entry);
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    /* storage full or unavailable; memory cache still holds latest data */
  }
  return entry;
}

/** Clear a single cache entry (or all app cache entries when key is omitted). */
export function clearCache(key) {
  if (key) {
    memory.delete(key);
    try {
      localStorage.removeItem(storageKey(key));
    } catch {
      /* ignore */
    }
    return;
  }
  memory.clear();
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export function isFresh(entry, ttlMs) {
  return Boolean(entry && Number.isFinite(entry.fetchedAt) && Date.now() - entry.fetchedAt < ttlMs);
}

/** Human-readable relative age string for tooltips and status badges. */
export function formatAge(fetchedAt, now = Date.now()) {
  if (!Number.isFinite(fetchedAt)) return '';
  const sec = Math.max(0, Math.floor((now - fetchedAt) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

/** How many entries the app has cached in localStorage, and roughly how big they are (for the settings screen). */
export function cacheStats() {
  let items = 0;
  let chars = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        items += 1;
        chars += (localStorage.getItem(k) ?? '').length;
      }
    }
  } catch {
    /* localStorage unavailable */
  }
  return { items, kb: Math.round((chars * 2) / 1024) }; // JS strings are UTF-16: about 2 bytes a character
}
