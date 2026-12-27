import { useId } from 'react';

// A realistic rock dove in flight, carrying a small orange Kabutar parcel. Pure SVG + CSS:
// the near and far wings beat around the shoulder (the far one a touch later and darker), the
// body lifts on each downstroke, and a soft shadow breathes below. Faces right.
// size = width in px. animate = false draws a still bird.
export default function Pigeon({ size = 96, animate = true, parcel = true, shadow = true, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (n) => `pg-${n}-${uid}`;
  const beat = '0.62s';

  return (
    <svg viewBox="0 0 140 110" width={size} height={size * (110 / 140)} className={className} aria-hidden="true"
      style={{ overflow: 'visible' }}>
      <style>{`
        .${id('bird')} { animation: ${id('bob')} ${beat} ease-in-out infinite; transform-origin: 70px 55px; }
        .${id('near')} { transform-origin: 74px 47px; animation: ${id('flap')} ${beat} cubic-bezier(.45,0,.55,1) infinite; }
        .${id('far')}  { transform-origin: 78px 44px; animation: ${id('flap')} ${beat} cubic-bezier(.45,0,.55,1) infinite; animation-delay: -0.04s; }
        .${id('shadow')} { transform-origin: 70px 104px; animation: ${id('shade')} ${beat} ease-in-out infinite; }
        .${id('swing')} { transform-origin: 64px 72px; animation: ${id('sway')} ${beat} ease-in-out infinite; }
        @keyframes ${id('flap')} {
          0%   { transform: rotate(34deg) scaleY(1); }
          42%  { transform: rotate(-52deg) scaleY(.72); }
          50%  { transform: rotate(-54deg) scaleY(.7); }
          100% { transform: rotate(34deg) scaleY(1); }
        }
        @keyframes ${id('bob')} { 0%, 100% { transform: translateY(3px) rotate(-1deg); } 45% { transform: translateY(-4px) rotate(1.5deg); } }
        @keyframes ${id('shade')} { 0%, 100% { transform: scaleX(1); opacity: .22; } 50% { transform: scaleX(.82); opacity: .14; } }
        @keyframes ${id('sway')} { 0%, 100% { transform: rotate(3deg); } 50% { transform: rotate(-4deg); } }
        @media (prefers-reduced-motion: reduce) {
          .${id('bird')}, .${id('near')}, .${id('far')}, .${id('shadow')}, .${id('swing')} { animation: none; }
        }
      `}</style>
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B4BDCB" />
          <stop offset=".55" stopColor="#8D98AB" />
          <stop offset="1" stopColor="#6B768A" />
        </linearGradient>
        <linearGradient id={id('wing')} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#A9B3C2" />
          <stop offset=".55" stopColor="#8B96A8" />
          <stop offset="1" stopColor="#4B5465" />
        </linearGradient>
        <linearGradient id={id('farwing')} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#7C8699" />
          <stop offset="1" stopColor="#3A4252" />
        </linearGradient>
        <linearGradient id={id('neck')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5FAE8E" stopOpacity=".9" />
          <stop offset=".5" stopColor="#7B6BB0" stopOpacity=".85" />
          <stop offset="1" stopColor="#8B98AC" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('head')} cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#9AA5B7" />
          <stop offset="1" stopColor="#5D677B" />
        </radialGradient>
        <linearGradient id={id('tail')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#8A95A8" />
          <stop offset=".72" stopColor="#7A8598" />
          <stop offset=".74" stopColor="#2F3542" />
          <stop offset="1" stopColor="#2F3542" />
        </linearGradient>
        <linearGradient id={id('box')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF8A3D" />
          <stop offset="1" stopColor="#E85D00" />
        </linearGradient>
      </defs>

      {shadow && <ellipse className={animate ? id('shadow') : ''} cx="70" cy="104" rx="30" ry="3.2" fill="#0F172A" opacity=".2" />}

      <g className={animate ? id('bird') : ''}>
        {/* far wing, behind the body */}
        <g className={animate ? id('far') : ''}>
          <path d="M78 44 C70 30 58 16 38 6 C36 5 34 6 35 8 L37 10 L31 9 L34 13 L28 13 L32 17 L27 18 L32 21 C42 30 56 40 70 49 Z"
            fill={`url(#${id('farwing')})`} />
        </g>

        {/* tail fan with the dark terminal band */}
        <path d="M42 50 L12 44 C9 44 8 47 10 48 L12 49 L8 52 L12 53 L9 57 L14 57 L13 60 C20 60 32 58 44 57 Z"
          fill={`url(#${id('tail')})`} />

        {/* parcel hanging from the feet */}
        {parcel && (
          <g className={animate ? id('swing') : ''}>
            <path d="M62 66 L60 73 M66 66 L68 73" stroke="#C9A27A" strokeWidth="1" strokeLinecap="round" />
            <rect x="55" y="72" width="18" height="15" rx="2.5" fill={`url(#${id('box')})`} />
            <path d="M64 72 V87 M55 78.5 H73" stroke="#FFD9B8" strokeWidth="1.6" />
            <rect x="55" y="72" width="18" height="15" rx="2.5" fill="none" stroke="#C24D00" strokeOpacity=".35" />
          </g>
        )}

        {/* body */}
        <path d="M40 50 C44 39 62 34 80 37 C90 38.5 96 42 97 48 C96 56 84 63 66 64 C54 64.6 45 60 40 50 Z"
          fill={`url(#${id('body')})`} />
        {/* belly light */}
        <path d="M50 57 C60 63 78 62 90 54 C84 60 72 64 62 63.5 C56 63 52 61 50 57 Z" fill="#C9D0DB" opacity=".55" />
        {/* tucked feet */}
        <path d="M61 63 L62 67 M66 63 L66 67" stroke="#C25C66" strokeWidth="1.6" strokeLinecap="round" />

        {/* neck joining body and head, with its green-purple sheen */}
        <path d="M80 38 C85 33 90 29 96 28 L104 33 C104 40 100 45 94 47 C88 48 83 45 80 42 Z" fill={`url(#${id('body')})`} />
        <path d="M82 38 C87 34 92 32 97 33 C99 38 97 43 92 45 C87 45 83 42 82 38 Z" fill={`url(#${id('neck')})`} />

        {/* head */}
        <circle cx="100" cy="33" r="7.4" fill={`url(#${id('head')})`} />
        {/* beak + white cere */}
        <path d="M106.4 31.6 L114.5 33.8 L106.5 35.4 Z" fill="#3A3F4A" />
        <ellipse cx="107" cy="31.8" rx="1.8" ry="1.1" fill="#ECEFF3" />
        {/* eye: orange iris */}
        <circle cx="102.2" cy="31.6" r="2.1" fill="#E8812B" />
        <circle cx="102.4" cy="31.6" r="1" fill="#111" />
        <circle cx="102.8" cy="31.1" r=".4" fill="#fff" />

        {/* near wing, in front of the body */}
        <g className={animate ? id('near') : ''}>
          <path d="M74 47 C66 32 54 18 32 7 C29.5 5.8 27.5 7.5 29 9.5 L31 11.5 L24.5 11 L28 15.5 L21.5 15.8 L26 20 L20.5 21.5 L26 24.5 L22 27 L28 28.5 C40 36 54 45 68 54 Z"
            fill={`url(#${id('wing')})`} />
          {/* primary feather lines */}
          <path d="M44 18 L30 12 M46 22 L28 17 M48 26 L27 22 M50 30 L28 27" stroke="#3A4252" strokeOpacity=".45" strokeWidth=".9" strokeLinecap="round" />
          {/* the rock dove's two black wing bars */}
          <path d="M66 49 C62 43 58 38 54 35" stroke="#262B35" strokeOpacity=".85" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <path d="M60 51 C56 45 52 41 48 38" stroke="#262B35" strokeOpacity=".85" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          {/* covert highlight */}
          <path d="M72 48 C68 40 63 34 57 29" stroke="#C8D0DC" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </g>
      </g>
    </svg>
  );
}
