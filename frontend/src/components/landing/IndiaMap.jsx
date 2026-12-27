import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { gsap, ScrollTrigger } from './smooth';
import { prefersReducedMotion } from './hooks';
import SectionIntro from './SectionIntro';
import { W, H, px, py, DOTS, arcPath } from './indiaGeo';

const CITIES = {
  Delhi: { ll: [77.2, 28.6], label: [0, -12, 'middle'] },
  Patna: { ll: [85.1, 25.6], label: [10, 4, 'start'] },
  Mumbai: { ll: [72.9, 19.1], label: [-10, 4, 'end'] },
  Pune: { ll: [73.9, 18.5], label: [10, 12, 'start'] },
  Bengaluru: { ll: [77.6, 13.0], label: [0, 20, 'middle'] },
  Hyderabad: { ll: [78.5, 17.4], label: [10, 4, 'start'] },
  Kolkata: { ll: [88.4, 22.6], label: [10, 4, 'start'] },
};
const ROUTES = [['Delhi', 'Patna'], ['Mumbai', 'Pune'], ['Bengaluru', 'Hyderabad'], ['Kolkata', 'Patna']];

const pos = (name) => ({ x: px(CITIES[name].ll[0]), y: py(CITIES[name].ll[1]) });
const arc = (a, b) => arcPath(pos(a), pos(b));

export default function IndiaMap() {
  const navigate = useNavigate();
  const root = useRef(null);
  const paths = useRef([]);
  const [hover, setHover] = useState(-1);
  const [reduce] = useState(() => prefersReducedMotion());

  // Routes draw themselves as the section scrolls into view
  useEffect(() => {
    const ctx = gsap.context(() => {
      paths.current.forEach((p, i) => {
        if (!p) return;
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: reduce ? 0 : len });
        if (!reduce) {
          ScrollTrigger.create({
            trigger: root.current, start: 'top 65%', once: true,
            onEnter: () => gsap.to(p, { strokeDashoffset: 0, duration: 1.8, delay: 0.2 + i * 0.3, ease: 'power2.out' }),
          });
        }
      });
      if (!reduce) {
        gsap.from('.map-city', { opacity: 0, duration: 0.6, stagger: 0.08, scrollTrigger: { trigger: root.current, start: 'top 65%', once: true } });
      }
    }, root);
    return () => ctx.revert();
  }, [reduce]);

  const names = [...new Set(ROUTES.flat())];

  return (
    <section id="routes" ref={root} className="scroll-mt-16 relative overflow-hidden bg-gradient-to-b from-canvas via-[#FFF6EC] to-canvas">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-16 items-center">
        <div className="relative order-2 lg:order-1">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-w-[560px] mx-auto" role="img"
            aria-label="Illustrative map of India with example routes between Delhi and Patna, Mumbai and Pune, Bengaluru and Hyderabad, and Kolkata and Patna">
            <path d={DOTS} fill="none" stroke="#E2C09A" strokeWidth="3.6" strokeLinecap="round" />
            {ROUTES.map(([a, b], i) => (
              <path key={`base-${i}`} d={arc(a, b)} fill="none" stroke="#FFD0AB" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
            ))}
            {ROUTES.map(([a, b], i) => (
              <path key={`route-${i}`} id={`route-${i}`} ref={(el) => { paths.current[i] = el; }} d={arc(a, b)} fill="none"
                stroke="#FF6B0A" strokeLinecap="round" strokeWidth={hover === i ? 5 : 3.2} opacity={hover === -1 || hover === i ? 1 : 0.3}
                style={{ transition: 'stroke-width .2s, opacity .2s' }} />
            ))}
            {/* a parcel travelling along each route */}
            {!reduce && ROUTES.map((_, i) => (
              <g key={`parcel-${i}`}>
                <rect x="-6" y="-5" width="12" height="10" rx="2" fill="#FF6B0A" stroke="#fff" strokeWidth="1.5" />
                <rect x="-1" y="-5" width="2" height="10" fill="#FFE8D5" />
                <animateMotion dur={`${6 + i}s`} begin={`${1.2 + i * 1.1}s`} repeatCount="indefinite" rotate="0">
                  <mpath href={`#route-${i}`} />
                </animateMotion>
              </g>
            ))}
            {names.map((n) => {
              const { x, y } = pos(n); const [dx, dy, anchor] = CITIES[n].label;
              return (
                <g key={n} className="map-city">
                  <circle cx={x} cy={y} r="9" fill="#FF6B0A" opacity="0.16" />
                  <circle cx={x} cy={y} r="4.5" fill="#0F172A" stroke="#fff" strokeWidth="1.5" />
                  <text x={x + dx} y={y + dy} textAnchor={anchor} fontSize="12.5" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif"
                    stroke="#FFF6EC" strokeWidth="3" paintOrder="stroke">{n}</text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="order-1 lg:order-2">
          <SectionIntro eyebrow="Across India" title="Routes people already travel."
            body="Every day people take trains, buses and flights between Indian cities. Kabutar lets them carry a little more for someone who needs it sent along the same way." />
          <ul className="mt-8 space-y-2.5">
            {ROUTES.map(([a, b], i) => (
              <li key={`${a}-${b}`}>
                <button type="button" onClick={() => navigate('/trips', { state: { from: a, to: b } })}
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} onFocus={() => setHover(i)} onBlur={() => setHover(-1)}
                  className="group w-full flex items-center gap-3 bg-white border border-slate-200 hover:border-kb-300 rounded-2xl px-4 h-14 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
                  <span className="w-2 h-2 rounded-full bg-kb-500 shrink-0" />
                  <span className="flex-1 text-[15px] font-semibold text-slate-900">{a} <ArrowRight size={13} className="inline -mt-0.5 text-slate-400" /> {b}</span>
                  <span className="text-[13px] font-semibold text-kb-600 inline-flex items-center gap-1">Search trips <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-slate-500">These are example routes, shown for illustration. Search to see the trips that are actually posted.</p>
        </div>
      </div>
    </section>
  );
}
