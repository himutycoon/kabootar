import { useEffect, useState } from 'react';
import { LOADING_QUOTES } from '../lib/loadingQuotes';

// Rotates friendly lines with a soft fade/slide, Myntra-style. Starts after `delay` ms so quick
// loads never show it.
export default function LoadingQuotes({ quotes = LOADING_QUOTES, delay = 900, every = 2800, className = '' }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * quotes.length));
  const [ready, setReady] = useState(delay === 0);

  useEffect(() => {
    if (delay === 0) return undefined;
    const t = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  useEffect(() => {
    if (!ready) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % quotes.length), every);
    return () => clearInterval(t);
  }, [ready, every, quotes.length]);

  if (!ready) return null;
  return (
    <p className={`relative overflow-hidden ${className}`} aria-live="polite">
      <style>{`@keyframes lq-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) { .lq-line { animation: none !important } }`}</style>
      <span key={i} className="lq-line block" style={{ animation: 'lq-in .45s cubic-bezier(.2,.8,.2,1) both' }}>
        {quotes[i % quotes.length]}
      </span>
    </p>
  );
}
