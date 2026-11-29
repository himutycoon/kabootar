import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { gsap, ScrollTrigger } from './smooth';
import { prefersReducedMotion } from './hooks';
import SectionIntro from './SectionIntro';

// A simplified outline of India (lon, lat), used only to lay out a dotted map. It is a stylised
// illustration, not a survey-accurate boundary.
const OUTLINE = [
  [74.3, 36.9], [76.0, 37.0], [77.8, 35.6], [79.2, 34.4], [78.9, 32.9], [79.8, 32.3], [78.7, 31.2], [80.3, 30.3], [81.1, 30.1], [80.2, 28.8],
  [82.0, 27.9], [83.8, 27.4], [85.8, 26.6], [88.1, 26.5], [88.1, 27.8], [88.9, 27.3], [89.9, 26.8], [91.6, 27.0], [92.8, 27.8], [94.5, 29.3],
  [96.2, 28.3], [97.4, 28.3], [96.8, 27.2], [95.9, 26.7], [95.1, 26.0], [94.6, 25.2], [94.3, 23.9], [93.4, 23.1], [93.1, 22.2], [92.5, 22.1],
  [92.0, 23.6], [91.4, 24.0], [91.0, 25.2], [90.1, 25.2], [89.8, 26.0], [89.0, 26.1], [88.6, 25.2], [88.4, 24.6], [88.8, 23.5], [88.7, 22.5],
  [89.0, 21.7], [87.0, 21.3], [86.9, 20.3], [85.5, 19.6], [84.5, 18.8], [83.2, 17.6], [82.2, 16.8], [80.9, 15.7], [80.3, 13.9], [80.3, 13.0],
  [79.8, 11.6], [79.3, 10.3], [78.2, 8.9], [77.5, 8.1], [76.6, 8.8], [76.2, 10.2], [75.3, 12.0], [74.6, 13.6], [74.1, 15.0], [73.7, 16.5],
  [73.0, 17.8], [72.8, 19.3], [72.7, 20.7], [72.6, 21.8], [72.3, 21.0], [71.0, 20.8], [70.2, 21.2], [69.2, 22.3], [68.8, 22.9], [68.3, 23.6],
  [68.7, 23.9], [69.5, 24.3], [70.3, 24.9], [71.0, 24.5], [70.9, 25.6], [70.0, 26.5], [70.4, 27.6], [71.9, 27.9], [73.0, 29.4], [74.5, 30.6],
  [75.0, 31.5], [74.6, 32.5], [74.0, 33.8], [73.8, 35.2],
];

const W = 560, H = 620, SX = 0.93 * 19.5, SY = 19.5;
const px = (lon) => 10 + (lon - 68) * SX;
const py = (lat) => 10 + (37.5 - lat) * SY;

const inside = (lon, lat) => {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// One path of tiny round dots (a zero-length line with round caps), computed once
const DOTS = (() => {
  let d = '';
  for (let lat = 7.8; lat <= 37; lat += 0.55) {
    for (let lon = 68.2; lon <= 97.5; lon += 0.55) {
      if (inside(lon, lat)) d += `M${px(lon).toFixed(1)} ${py(lat).toFixed(1)}h0`;
    }
  }
  return d;
})();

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
function arc(a, b) {
  const p = pos(a), q = pos(b);
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; } // bow upwards
  const bow = Math.min(70, len * 0.3);
  return `M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${((p.x + q.x) / 2 + nx * bow).toFixed(1)} ${((p.y + q.y) / 2 + ny * bow).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
}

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
