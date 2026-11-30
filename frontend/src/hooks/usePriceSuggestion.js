import { useEffect, useState } from 'react';
import api from '../lib/api';

// A fair price range for a route and weight, from real deals on Kabutar (null when there is no data yet)
export default function usePriceSuggestion(from, to, weight) {
  const w = Number(weight);
  const key = from?.trim() && to?.trim() && w > 0 ? `${from}|${to}|${w}` : null;
  const [result, setResult] = useState({ key: null, value: null });
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    const t = setTimeout(() => {
      api.get('/parcels/price-suggestion', { params: { from, to, weight: w } })
        .then(r => { if (live) setResult({ key, value: r.data.suggestion || null }); })
        .catch(() => { if (live) setResult({ key, value: null }); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return result.key === key ? result.value : null;
}

export const suggestionBasis = (s) => ({
  route_deals: `Based on ${s.sample} agreed deals on this route`,
  route_travellers: "Based on travellers' rates on this route",
  all_deals: 'Based on deals across Kabutar',
}[s?.basis] || '');
