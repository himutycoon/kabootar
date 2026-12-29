import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SectionIntro from './SectionIntro';
import LoginMap from '../LoginMap';

// "Across India" section: the same live flight-tracker map as the sign-in screen, on a dark band,
// next to example routes. The map is only mounted once the section is near the viewport, so the
// animation never costs anything at the top of the page.
const ROUTES = [['Delhi', 'Patna'], ['Mumbai', 'Pune'], ['Bengaluru', 'Hyderabad'], ['Kolkata', 'Patna']];

export default function IndiaMap() {
  const navigate = useNavigate();
  const root = useRef(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = root.current;
    if (!el || near) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '300px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return (
    <section id="routes" ref={root} className="scroll-mt-16 relative overflow-hidden bg-[#0B1220] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_30%_50%,rgba(255,107,10,0.10),transparent_70%)]" />
      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-[1.1fr_0.9fr] lg:grid-rows-[1fr_auto_1fr] gap-x-14">
        {/* phones: heading, map, routes. Desktop: map on the left, heading and routes on the right */}
        <div className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <SectionIntro inverted eyebrow="Across India" title="Routes people already travel."
            body="Every day people take trains, buses and flights between Indian cities. Kabutar lets them carry a little more for someone who needs it sent along the same way." />
        </div>

        <div className="relative h-[420px] sm:h-[540px] lg:h-[640px] mt-4 lg:mt-0 lg:col-start-1 lg:row-start-1 lg:row-span-3 lg:self-center">
          {near && <LoginMap className="absolute inset-0" />}
        </div>

        <div className="mt-2 lg:mt-8 lg:col-start-2 lg:row-start-2">
          <ul className="space-y-2.5">
            {ROUTES.map(([a, b]) => (
              <li key={`${a}-${b}`}>
                <button type="button" onClick={() => navigate('/trips', { state: { from: a, to: b } })}
                  className="group w-full flex items-center gap-3 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-kb-500/60 rounded-2xl px-4 h-14 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-500/30">
                  <span className="w-2 h-2 rounded-full bg-kb-500 shadow-[0_0_10px_2px_rgba(255,107,10,0.6)] shrink-0" />
                  <span className="flex-1 text-[15px] font-semibold text-white">{a} <ArrowRight size={13} className="inline -mt-0.5 text-slate-500" /> {b}</span>
                  <span className="text-[13px] font-semibold text-kb-300 inline-flex items-center gap-1">Search trips <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-slate-500">The map and routes are illustrations. Search to see the trips that are actually posted.</p>
        </div>
      </div>
    </section>
  );
}
