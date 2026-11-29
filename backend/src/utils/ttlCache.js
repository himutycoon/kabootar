// Tiny in-memory cache for public, expensive-to-compute answers (stats, trending routes).
// Concurrent callers share one computation, and a failed computation is never cached.
const store = new Map(); // key -> { at, data, pending }

async function cached(key, ttlMs, compute) {
  const hit = store.get(key);
  if (hit?.data !== undefined && Date.now() - hit.at < ttlMs) return hit.data;
  if (hit?.pending) return hit.pending;
  const pending = Promise.resolve().then(compute)
    .then((data) => { store.set(key, { at: Date.now(), data }); return data; })
    .catch((err) => { store.delete(key); throw err; });
  store.set(key, { ...(hit || {}), pending });
  return pending;
}

const clearCache = (key) => (key ? store.delete(key) : store.clear());

module.exports = { cached, clearCache };
