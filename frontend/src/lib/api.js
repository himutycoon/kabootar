import axios from 'axios';
import { Capacitor } from '@capacitor/core';

// Render free tier cold-starts take up to 50 seconds.
// Android app needs a longer timeout than a browser tab.
const TIMEOUT = Capacitor.isNativePlatform() ? 60000 : 15000;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: TIMEOUT,
});

// ── Slow-request tracking ─────────────────────────────────────────────────────
// 0 = fine, 1 = a request has taken over 2.5 s, 2 = over 9 s (server waking up / bad network).
// <SlowNetworkPill> listens and shows a friendly note. Uploads are left out: they're slow by nature.
const pending = new Map();
const slowListeners = new Set();
let slowLevel = 0, seq = 0, ticker = null;
function checkSlow() {
  let oldest = Infinity;
  for (const t of pending.values()) oldest = Math.min(oldest, t);
  const age = pending.size ? Date.now() - oldest : 0;
  const level = age > 9000 ? 2 : age > 2500 ? 1 : 0;
  if (level !== slowLevel) { slowLevel = level; slowListeners.forEach((fn) => fn(level)); }
  if (!pending.size && ticker) { clearInterval(ticker); ticker = null; }
}
function track(config) {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) return;
  config._kbReq = ++seq;
  pending.set(config._kbReq, Date.now());
  if (!ticker) ticker = setInterval(checkSlow, 500);
}
function untrack(config) {
  if (config?._kbReq && pending.delete(config._kbReq)) checkSlow();
}
export function onSlowNetwork(fn) {
  slowListeners.add(fn);
  fn(slowLevel);
  return () => slowListeners.delete(fn);
}

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kabootar_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  track(config);
  return config;
});

// Handle 401 (expired session) and banned accounts globally
api.interceptors.response.use(
  (res) => { untrack(res.config); return res; },
  (err) => {
    untrack(err.config);
    if (err.response?.status === 401 || err.response?.data?.banned) {
      localStorage.removeItem('kabootar_token');
      localStorage.removeItem('kabootar_user');
      if (err.response?.data?.banned) {
        import('react-hot-toast').then(({ default: toast }) => {
          toast.error(err.response.data.message || 'Your account has been suspended.', { duration: 8000 });
        });
      }
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
