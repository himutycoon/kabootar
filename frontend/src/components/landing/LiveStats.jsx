import { useEffect, useRef, useState } from 'react';
import api from '../../lib/api';
import { prefersReducedMotion, useInView } from './hooks';

// Counts up to a number once it scrolls into view
function CountUp({ to }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  const [n, setN] = useState(() => (prefersReducedMotion() ? to : 0));
  useEffect(() => {
    if (!inView || n === to) return undefined;
    let raf; const start = performance.now(), dur = 1400;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref}>{n.toLocaleString('en-IN')}</span>;
}

// Real numbers from the server. A figure is shown only once it is big enough to mean something,
// and the whole strip stays hidden until then, so nothing here is ever made up or padded.
const MIN = 5;
export default function LiveStats() {
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get('/trips/stats').then(r => setStats(r.data)).catch(() => {}); }, []);
  const items = stats ? [
    [stats.activeTrips, 'upcoming trips'],
    [stats.activeRoutes, 'departure cities'],
    [stats.verifiedUsers, 'ID-verified members'],
  ].filter(([n]) => n >= MIN) : [];
  if (!items.length) return null;
  return (
    <section aria-label="Kabutar right now" className="bg-slate-900">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-wrap items-center justify-center gap-x-14 gap-y-5">
        {items.map(([n, label]) => (
          <div key={label} className="text-center">
            <p className="text-[34px] leading-none font-semibold text-white tracking-tight"><CountUp to={n} /></p>
            <p className="mt-1.5 text-[13px] text-slate-400">{label}</p>
          </div>
        ))}
        <p className="basis-full text-center text-[11px] text-slate-500">Live from the app</p>
      </div>
    </section>
  );
}
