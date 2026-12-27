import { W, H, px, py, DOTS, arcPath } from './landing/indiaGeo';

// Decorative dark map for the sign-in screen: glowing cities, and arcs that light up one after
// another with a comet running along each, like trips moving across India. Pure SVG + CSS.
const CITIES = {
  Delhi: [77.2, 28.6], Jaipur: [75.8, 26.9], Lucknow: [80.9, 26.8], Patna: [85.1, 25.6],
  Ahmedabad: [72.6, 23.0], Kolkata: [88.4, 22.6], Mumbai: [72.9, 19.1], Pune: [73.9, 18.5],
  Hyderabad: [78.5, 17.4], Bengaluru: [77.6, 13.0], Chennai: [80.3, 13.1], Guwahati: [91.7, 26.1],
};
const LABELS = ['Delhi', 'Mumbai', 'Bengaluru', 'Kolkata', 'Hyderabad'];
const ROUTES = [
  ['Delhi', 'Mumbai'], ['Bengaluru', 'Hyderabad'], ['Kolkata', 'Patna'], ['Jaipur', 'Ahmedabad'],
  ['Chennai', 'Bengaluru'], ['Lucknow', 'Delhi'], ['Pune', 'Hyderabad'], ['Guwahati', 'Kolkata'],
  ['Mumbai', 'Bengaluru'], ['Patna', 'Delhi'],
];
const CYCLE = 8; // seconds for one route's light-up loop

const pos = (n) => ({ x: px(CITIES[n][0]), y: py(CITIES[n][1]) });

const CSS = `
.lm-arc { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; animation: lm-draw ${CYCLE}s ease-in-out infinite; }
.lm-comet { stroke-dasharray: .1 1.1; stroke-dashoffset: .1; opacity: 0; animation: lm-comet ${CYCLE}s ease-in-out infinite; }
.lm-pulse { transform-box: fill-box; transform-origin: center; animation: lm-pulse 3.2s ease-out infinite; }
@keyframes lm-draw { 0% { stroke-dashoffset: 1; opacity: 0 } 6% { opacity: .9 } 28% { stroke-dashoffset: 0; opacity: .9 } 55% { stroke-dashoffset: 0; opacity: .55 } 70%, 100% { stroke-dashoffset: 0; opacity: 0 } }
@keyframes lm-comet { 0% { stroke-dashoffset: .1; opacity: 0 } 4% { opacity: 1 } 30% { stroke-dashoffset: -1; opacity: 1 } 31%, 100% { stroke-dashoffset: -1; opacity: 0 } }
@keyframes lm-pulse { 0% { transform: scale(.6); opacity: .7 } 80%, 100% { transform: scale(2.6); opacity: 0 } }
@media (prefers-reduced-motion: reduce) {
  .lm-arc { animation: none; stroke-dashoffset: 0; opacity: .5 }
  .lm-comet, .lm-pulse { animation: none; display: none }
}`;

export default function LoginMap({ className = '', labels = true }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <style>{CSS}</style>
      <defs>
        <radialGradient id="lm-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FF6B0A" stopOpacity=".18" />
          <stop offset="100%" stopColor="#FF6B0A" stopOpacity="0" />
        </radialGradient>
        <filter id="lm-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <rect width={W} height={H} fill="url(#lm-glow)" />
      <path d={DOTS} fill="none" stroke="#33415C" strokeWidth="3.4" strokeLinecap="round" />

      {ROUTES.map(([a, b], i) => {
        const d = arcPath(pos(a), pos(b), 90);
        const delay = `${-((ROUTES.length - i) * CYCLE) / ROUTES.length}s`;
        return (
          <g key={`${a}-${b}`}>
            <path d={d} fill="none" stroke="#FF8A3D" strokeOpacity=".14" strokeWidth="1.5" strokeDasharray="2 5" />
            <path d={d} pathLength="1" className="lm-arc" style={{ animationDelay: delay }}
              fill="none" stroke="#FF8A3D" strokeWidth="2.2" strokeLinecap="round" />
            <path d={d} pathLength="1" className="lm-comet" style={{ animationDelay: delay }}
              fill="none" stroke="#FFD2AE" strokeWidth="6" strokeLinecap="round" filter="url(#lm-blur)" />
            <path d={d} pathLength="1" className="lm-comet" style={{ animationDelay: delay }}
              fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        );
      })}

      {Object.keys(CITIES).map((n, i) => {
        const { x, y } = pos(n);
        return (
          <g key={n}>
            <circle cx={x} cy={y} r="7" fill="#FF6B0A" opacity=".5" className="lm-pulse" style={{ animationDelay: `${(i * 0.53) % 3.2}s` }} />
            <circle cx={x} cy={y} r="4" fill="#FF8A3D" stroke="#0B1220" strokeWidth="1.5" />
            {labels && LABELS.includes(n) && (
              <text x={x} y={y - 12} textAnchor="middle" fontSize="13" fontWeight="600" fill="#CBD5E1"
                fontFamily="Inter, sans-serif" stroke="#0B1220" strokeWidth="3" paintOrder="stroke">{n}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
