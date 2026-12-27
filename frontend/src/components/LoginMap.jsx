import { useEffect, useRef, useState } from 'react';
import { GEO_W as W, GEO_H as H, project, INDIA_PATH, STATES_PATH } from './loginMapGeo';

// Sign-in backdrop: an accurate map of India with a live, flight-tracker style network on top.
// Two stacked SVGs: a static layer (map, lighting, hairline network: drawn once, so its blur
// filters cost nothing per frame) and a live layer driven by one requestAnimationFrame loop that
// runs a few "flights" at a time: comet trail, glowing head, parcel or traveller marker, arrival
// pulse, labels only for cities in play, and an occasional status chip.
// variant="hero" is the welcome screen; "ambient" is the faint corner map on the later steps.

const CITY = {
  Delhi:     { ll: [77.21, 28.61], l: [0, -12, 'middle'], major: true },
  Mumbai:    { ll: [72.88, 19.08], l: [-10, 4, 'end'], major: true },
  Bengaluru: { ll: [77.59, 12.97], l: [-10, 12, 'end'], major: true },
  Kolkata:   { ll: [88.36, 22.57], l: [10, 4, 'start'], major: true },
  Hyderabad: { ll: [78.49, 17.39], l: [10, 4, 'start'] },
  Chennai:   { ll: [80.27, 13.08], l: [10, 4, 'start'] },
  Pune:      { ll: [73.86, 18.52], l: [9, 13, 'start'] },
  Lucknow:   { ll: [80.95, 26.85], l: [10, 4, 'start'] },
  Jaipur:    { ll: [75.79, 26.91], l: [-10, 4, 'end'] },
  Ahmedabad: { ll: [72.57, 23.02], l: [-10, 4, 'end'] },
  Patna:     { ll: [85.14, 25.59], l: [0, -11, 'middle'] },
  Guwahati:  { ll: [91.74, 26.14], l: [0, -11, 'middle'] },
};
const NAMES = Object.keys(CITY);
const P = Object.fromEntries(NAMES.map((n) => [n, project(...CITY[n].ll)]));

const ROUTES = [
  ['Delhi', 'Mumbai'], ['Delhi', 'Bengaluru'], ['Delhi', 'Kolkata'], ['Mumbai', 'Bengaluru'],
  ['Mumbai', 'Hyderabad'], ['Pune', 'Delhi'], ['Jaipur', 'Mumbai'], ['Lucknow', 'Mumbai'],
  ['Hyderabad', 'Kolkata'], ['Chennai', 'Delhi'], ['Bengaluru', 'Kolkata'], ['Chennai', 'Mumbai'],
  ['Lucknow', 'Bengaluru'], ['Jaipur', 'Hyderabad'], ['Ahmedabad', 'Kolkata'], ['Guwahati', 'Delhi'],
  ['Patna', 'Pune'], ['Chennai', 'Hyderabad'], ['Ahmedabad', 'Delhi'], ['Patna', 'Bengaluru'],
];
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// A flight-path arc from a to b, always bowing to the north-west side so a route looks the same
// in either direction
function arc(a, b) {
  const p = P[a], q = P[b];
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  const bow = Math.min(105, len * 0.24);
  const cx = (p.x + q.x) / 2 + nx * bow, cy = (p.y + q.y) / 2 + ny * bow;
  return {
    d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`,
    apex: { x: (p.x + 2 * cx + q.x) / 4, y: (p.y + 2 * cy + q.y) / 4 },
    len,
  };
}
const NETWORK = ROUTES.map(([a, b]) => arc(a, b).d).join('');

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TAILS = [0.3, 0.15, 0.055];          // trail layers: long faint glow → short bright core
const DRAIN_MS = 650;                       // trail sliding into the destination after landing
const FADE_MS = 1300;                       // route line fading after landing

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function LoginMap({ className = '', variant = 'hero' }) {
  const hero = variant === 'hero';
  const wrap = useRef(null);
  const live = useRef(null);
  const [k, setK] = useState(1);            // view units per screen pixel, keeps text/markers a fixed size
  const [reduce] = useState(prefersReduced);

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const scale = Math.min(r.width / W, r.height / H);   // matches preserveAspectRatio="meet"
      setK(Math.min(2.2, Math.max(0.6, 1 / scale)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── the live network ──
  useEffect(() => {
    const svg = live.current;
    if (!svg || reduce) return undefined;
    const $ = (sel, root = svg) => root.querySelector(sel);
    const slots = [...svg.querySelectorAll('[data-slot]')].map((g) => ({
      g, line: $('.f-line', g), trails: [...g.querySelectorAll('.f-trail')], head: $('.f-head', g),
      parcel: $('.f-parcel', g), plane: $('.f-plane', g),
      state: 'idle', nextAt: 300 + Math.random() * 900 + Number(g.dataset.slot) * 900,
    }));
    const cities = Object.fromEntries(NAMES.map((n) => [n, {
      ring: $(`[data-ring="${n}"]`), ring2: $(`[data-ring2="${n}"]`), core: $(`[data-core="${n}"]`),
      label: $(`[data-label="${n}"]`), hit: -1e9, labelUntil: CITY[n].major && hero ? Infinity : 0, op: 0,
    }]));
    const chip = hero ? {
      g: $('.f-chip'), box: $('.f-chip rect'), t1: $('.f-chip .t1'), t2: $('.f-chip .t2'),
      owner: null, shownAt: 0, hideAt: 0, lastAt: -1e9, op: 0,
    } : null;

    let clock = 0, last = performance.now(), lastArrival = null, raf = 0;

    const spawn = (s) => {
      const busy = new Set(slots.filter((o) => o.state !== 'idle').map((o) => o.key));
      let cands = ROUTES.filter(([a, b]) => !busy.has(key(a, b)));
      if (lastArrival && Math.random() < 0.55) {
        const chained = cands.filter((r) => r.includes(lastArrival));
        if (chained.length) cands = chained;
      }
      const r = cands[Math.floor(Math.random() * cands.length)];
      const [from, to] = lastArrival && r.includes(lastArrival)
        ? (r[0] === lastArrival ? r : [r[1], r[0]])
        : (Math.random() < 0.5 ? r : [r[1], r[0]]);
      const geo = arc(from, to);
      s.line.setAttribute('d', geo.d);
      s.trails.forEach((t) => t.setAttribute('d', geo.d));
      s.len = s.line.getTotalLength();
      Object.assign(s, {
        state: 'fly', from, to, key: key(from, to), t0: clock,
        dur: 2600 + geo.len * 11, kind: Math.random() < 0.55 ? 'parcel' : 'traveller', arrived: false,
      });
      s.parcel.style.display = s.kind === 'parcel' ? '' : 'none';
      s.plane.style.display = s.kind === 'traveller' ? '' : 'none';
      cities[from].hit = clock; cities[from].small = true;
      cities[from].labelUntil = Math.max(cities[from].labelUntil, clock + 1900);
      cities[to].labelUntil = Math.max(cities[to].labelUntil, clock + s.dur + 2600);

      if (chip && !chip.owner && clock - chip.lastAt > 4800 && s.dur > 3600 && Math.random() < 0.7) {
        chip.owner = s; chip.lastAt = clock; chip.shownAt = clock + 450; chip.hideAt = Math.min(clock + s.dur - 200, chip.shownAt + 3000);
        chip.t1.textContent = `${from} → ${to}`;
        chip.t2.textContent = s.kind === 'parcel' ? 'Parcel in transit' : `Traveller heading to ${to}`;
        const kk = Number(svg.dataset.k) || 1;
        const w = Math.max(chip.t1.getComputedTextLength(), chip.t2.getComputedTextLength()) + 30 * kk;
        const h = 36 * kk;
        const x = Math.min(W - w - 6, Math.max(6, geo.apex.x - w / 2));
        const y = Math.max(6, geo.apex.y - h - 14 * kk);
        chip.box.setAttribute('width', w.toFixed(1));
        chip.pos = { x, y };
      }
    };

    const frame = (now) => {
      const dt = Math.min(64, now - last); last = now; clock += dt;

      for (const s of slots) {
        if (s.state === 'idle') {
          if (clock >= s.nextAt) spawn(s); else continue;
        }
        const el = clock - s.t0;
        const t = el / s.dur;
        let h;
        if (t <= 1) h = ease(t);
        else {
          if (!s.arrived) {
            s.arrived = true; s.arrAt = clock; lastArrival = s.to;
            cities[s.to].hit = clock; cities[s.to].small = false;
            if (chip?.owner === s) chip.hideAt = Math.min(chip.hideAt, clock);
          }
          h = 1 + ((clock - s.arrAt) / DRAIN_MS) * TAILS[0];
        }

        // route line: fades in on take-off, holds, fades after landing
        const lineOp = !s.arrived ? Math.min(1, el / 500) * 0.42 : 0.42 * Math.max(0, 1 - (clock - s.arrAt) / FADE_MS);
        s.line.style.opacity = lineOp.toFixed(3);

        // comet trail: each layer shows the slice [h - tail, h] of the route, clipped to it
        s.trails.forEach((tr, i) => {
          const b = Math.min(h, 1), a = Math.max(0, h - TAILS[i]);
          if (b <= a) tr.style.strokeDasharray = '0 3';
          else { tr.style.strokeDasharray = `${(b - a).toFixed(4)} 3`; tr.style.strokeDashoffset = (-a).toFixed(4); }
        });

        if (h <= 1) {
          const pt = s.line.getPointAtLength(h * s.len);
          const ahead = s.line.getPointAtLength(Math.min(s.len, h * s.len + 2));
          const behind = s.line.getPointAtLength(Math.max(0, h * s.len - 2));
          const ang = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 57.2958;
          s.head.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
          s.head.style.opacity = Math.min(1, el / 250).toFixed(2);
          s.plane.setAttribute('transform', `rotate(${ang.toFixed(1)})`);
        } else s.head.style.opacity = '0';

        if (s.arrived && clock - s.arrAt > Math.max(FADE_MS, DRAIN_MS)) {
          s.state = 'idle'; s.nextAt = clock + 250 + Math.random() * 1300;
          s.line.style.opacity = '0'; s.head.style.opacity = '0';
          s.trails.forEach((tr) => { tr.style.strokeDasharray = '0 3'; });
          if (chip?.owner === s) chip.owner = null;
        }
      }

      // cities: arrival/departure pulse, brief highlight, labels only while in play
      const f = Math.min(1, dt / 160);
      for (const n of NAMES) {
        const c = cities[n];
        const q = (clock - c.hit) / (c.small ? 900 : 1500);
        if (q >= 0 && q < 1) {
          const sz = c.small ? 9 : 20;
          c.ring.setAttribute('r', ((3 + sz * ease(q)) * (Number(svg.dataset.k) || 1)).toFixed(2));
          c.ring.style.opacity = ((1 - q) * (c.small ? 0.45 : 0.85)).toFixed(3);
          const q2 = Math.max(0, q - 0.18) / 0.82;
          c.ring2.setAttribute('r', ((3 + sz * 0.65 * ease(q2)) * (Number(svg.dataset.k) || 1)).toFixed(2));
          c.ring2.style.opacity = c.small ? '0' : ((1 - q2) * 0.5).toFixed(3);
          c.core.style.fill = q < 0.35 && !c.small ? '#FFFFFF' : '';
        } else if (c.ring.style.opacity !== '0') {
          c.ring.style.opacity = '0'; c.ring2.style.opacity = '0'; c.core.style.fill = '';
        }
        if (c.label) {
          const target = clock < c.labelUntil ? (c.labelUntil === Infinity ? 0.72 : 1) : 0;
          c.op += (target - c.op) * f;
          c.label.style.opacity = c.op.toFixed(3);
        }
      }

      if (chip) {
        const target = chip.owner && clock >= chip.shownAt && clock < chip.hideAt ? 1 : 0;
        chip.op += (target - chip.op) * Math.min(1, dt / 120);
        if (chip.pos) {
          chip.g.setAttribute('transform', `translate(${chip.pos.x.toFixed(1)} ${(chip.pos.y + (1 - chip.op) * 6).toFixed(1)})`);
        }
        chip.g.style.opacity = chip.op.toFixed(3);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduce, hero]);

  const slotsN = hero ? 4 : 2;
  const font = 'Inter, system-ui, sans-serif';
  const staticRoutes = reduce ? ROUTES.slice(0, 6).map(([a, b]) => arc(a, b)) : [];

  return (
    <div ref={wrap} className={`pointer-events-none select-none ${className}`} style={hero ? undefined : { aspectRatio: `${W} / ${H}` }} aria-hidden="true">
      {/* ── static layer ── */}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <linearGradient id="lm-land" x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="#1B2B4A" />
            <stop offset="0.55" stopColor="#142139" />
            <stop offset="1" stopColor="#0F192D" />
          </linearGradient>
          <radialGradient id="lm-heat" cx="0.46" cy="0.5" r="0.55">
            <stop offset="0" stopColor="#FF6B0A" stopOpacity="0.16" />
            <stop offset="0.6" stopColor="#FF6B0A" stopOpacity="0.04" />
            <stop offset="1" stopColor="#FF6B0A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lm-aura" cx="0.48" cy="0.48" r="0.52">
            <stop offset="0" stopColor="#FF6B0A" stopOpacity="0.13" />
            <stop offset="0.5" stopColor="#3B5BA0" stopOpacity="0.07" />
            <stop offset="1" stopColor="#0B1220" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lm-fade" cx="0.5" cy="0.5" r="0.62">
            <stop offset="0.5" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </radialGradient>
          <mask id="lm-grid-mask"><rect width={W} height={H} fill="url(#lm-fade)" /></mask>
          <pattern id="lm-dots" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="0.75" fill="#5A73A3" fillOpacity="0.35" />
          </pattern>
          <clipPath id="lm-clip"><path d={INDIA_PATH} /></clipPath>
          <filter id="lm-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="12" /></filter>
          <filter id="lm-rim" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
        </defs>

        <rect x={-W * 0.2} y={-H * 0.2} width={W * 1.4} height={H * 1.4} fill="url(#lm-aura)" />
        {/* flight-tracker graticule, every 4° */}
        <g mask="url(#lm-grid-mask)" stroke="#7C93C4" strokeOpacity="0.07" strokeWidth={0.8 * k}>
          {[70, 74, 78, 82, 86, 90, 94].map((lon) => { const { x } = project(lon, 0); return <line key={lon} x1={x} x2={x} y1="0" y2={H} />; })}
          {[8, 12, 16, 20, 24, 28, 32, 36].map((lat) => { const { y } = project(70, lat); return <line key={lat} y1={y} y2={y} x1="0" x2={W} />; })}
        </g>

        {/* land: drop shadow for depth, warm rim light, then the surface */}
        <path d={INDIA_PATH} fill="#02050C" opacity="0.75" transform="translate(5 14)" filter="url(#lm-shadow)" />
        <path d={INDIA_PATH} fill="none" stroke="#FF6B0A" strokeOpacity="0.32" strokeWidth="7" filter="url(#lm-rim)" />
        <path d={INDIA_PATH} fill="url(#lm-land)" />
        <g clipPath="url(#lm-clip)">
          <rect width={W} height={H} fill="url(#lm-dots)" />
          <rect width={W} height={H} fill="url(#lm-heat)" />
          <path d={STATES_PATH} fill="none" stroke="#9DB2DA" strokeOpacity="0.13" strokeWidth={0.7 * k} strokeLinejoin="round" />
        </g>
        <path d={INDIA_PATH} fill="none" stroke="#8EA7D8" strokeOpacity="0.5" strokeWidth={0.9 * k} strokeLinejoin="round" />

        {/* the whole network as hairlines */}
        <path d={NETWORK} fill="none" stroke="#FF8A3D" strokeOpacity={reduce ? 0.14 : 0.1} strokeWidth={0.8 * k} strokeDasharray={`${1.5 * k} ${3.5 * k}`} strokeLinecap="round" />
        {staticRoutes.map((r, i) => (
          <path key={i} d={r.d} fill="none" stroke="#FF8A3D" strokeOpacity="0.5" strokeWidth={1.4 * k} strokeLinecap="round" />
        ))}
      </svg>

      {/* ── live layer ── */}
      <svg ref={live} data-k={k} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <radialGradient id="lm-glow">
            <stop offset="0" stopColor="#FFD9B8" stopOpacity="0.95" />
            <stop offset="0.25" stopColor="#FF8A3D" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FF6B0A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lm-city-glow">
            <stop offset="0" stopColor="#FF8A3D" stopOpacity="0.5" />
            <stop offset="1" stopColor="#FF6B0A" stopOpacity="0" />
          </radialGradient>
        </defs>

        {!reduce && Array.from({ length: slotsN }, (_, i) => (
          <g key={i} data-slot={i}>
            <path className="f-line" fill="none" stroke="#FF8A3D" strokeWidth={1.3 * k} strokeLinecap="round" style={{ opacity: 0 }} />
            <path className="f-trail" pathLength="1" fill="none" stroke="#FF6B0A" strokeOpacity="0.16" strokeWidth={7 * k} strokeLinecap="round" style={{ strokeDasharray: '0 3' }} />
            <path className="f-trail" pathLength="1" fill="none" stroke="#FF8A3D" strokeOpacity="0.6" strokeWidth={2.6 * k} strokeLinecap="round" style={{ strokeDasharray: '0 3' }} />
            <path className="f-trail" pathLength="1" fill="none" stroke="#FFE3CC" strokeWidth={1.7 * k} strokeLinecap="round" style={{ strokeDasharray: '0 3' }} />
            <g className="f-head" style={{ opacity: 0 }}>
              <circle r={15 * k} fill="url(#lm-glow)" />
              <g className="f-parcel" transform={`scale(${k})`}>
                <rect x="-5.5" y="-5" width="11" height="10" rx="2" fill="#FF6B0A" stroke="#FFF4EA" strokeWidth="1.3" />
                <path d="M0 -5V5M-5.5 -1.2H5.5" stroke="#FFE3CC" strokeWidth="1.1" />
              </g>
              <g transform={`scale(${k})`}>
                <g className="f-plane">
                  <path d="M7 0L-3 -1.3L-6 -6L-7.6 -6L-5.6 -1.2L-8 -1L-9.5 -3L-10.6 -3L-9.6 0L-10.6 3L-9.5 3L-8 1L-5.6 1.2L-7.6 6L-6 6L-3 1.3Z"
                    fill="#FFF4EA" stroke="#FF6B0A" strokeWidth="0.9" strokeLinejoin="round" transform="translate(2 0)" />
                </g>
              </g>
            </g>
          </g>
        ))}

        {NAMES.map((n) => {
          const { x, y } = P[n]; const [dx, dy, anchor] = CITY[n].l;
          return (
            <g key={n}>
              <circle cx={x} cy={y} r={11 * k} fill="url(#lm-city-glow)" opacity={CITY[n].major ? 0.9 : 0.6} />
              <circle data-ring={n} cx={x} cy={y} r="0" fill="none" stroke="#FF8A3D" strokeWidth={1.4 * k} style={{ opacity: 0 }} />
              <circle data-ring2={n} cx={x} cy={y} r="0" fill="none" stroke="#FFC9A0" strokeWidth={1 * k} style={{ opacity: 0 }} />
              <circle data-core={n} cx={x} cy={y} r={(CITY[n].major ? 3.6 : 2.8) * k} fill="#FF8A3D" stroke="#0B1220" strokeWidth={1.4 * k}
                style={{ transition: 'fill .25s' }} />
              {hero && (
                <text data-label={n} x={x + dx * k} y={y + dy * k} textAnchor={anchor} fontFamily={font}
                  fontSize={11.5 * k} fontWeight="600" letterSpacing={0.2 * k} fill="#E2E8F0"
                  stroke="#0B1220" strokeWidth={3.2 * k} strokeOpacity="0.85" paintOrder="stroke"
                  style={{ opacity: reduce && CITY[n].major ? 0.72 : 0 }}>{n}</text>
              )}
            </g>
          );
        })}

        {hero && !reduce && (
          <g className="f-chip" style={{ opacity: 0 }}>
            <rect x="0" y="0" width="160" height={36 * k} rx={10 * k} fill="#0E1A2F" fillOpacity="0.85" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth={k} />
            <circle cx={12.5 * k} cy={13 * k} r={2.8 * k} fill="#FF6B0A" className="animate-pulse" />
            <text className="t1" x={21 * k} y={16.5 * k} fontFamily={font} fontSize={10.5 * k} fontWeight="600" fill="#F8FAFC" />
            <text className="t2" x={21 * k} y={28.5 * k} fontFamily={font} fontSize={9.5 * k} fill="#94A3B8" />
          </g>
        )}
      </svg>

      {hero && (
        <span className="hidden lg:inline-flex absolute left-6 bottom-6 items-center gap-2 h-7 px-3 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-semibold tracking-[0.08em] uppercase text-slate-400 backdrop-blur">
          <span className="relative flex w-1.5 h-1.5">
            {!reduce && <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-70" />}
            <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </span>
          Live network
        </span>
      )}
    </div>
  );
}
