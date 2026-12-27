import { useEffect, useState } from 'react';
import { onSlowNetwork } from '../lib/api';
import { LOADING_QUOTES, SLOW_QUOTES } from '../lib/loadingQuotes';
import LoadingQuotes from './LoadingQuotes';

// Floating note that appears only when a request is slow (server waking up, weak network) and
// leaves as soon as it's answered. Sits above the bottom nav and the ad banner on phones.
export default function SlowNetworkPill() {
  const [level, setLevel] = useState(0);
  useEffect(() => onSlowNetwork(setLevel), []);

  return (
    <div aria-hidden={level === 0}
      className="kb-slow-pill pointer-events-none fixed left-1/2 z-[60] w-[min(92vw,380px)]"
      style={{
        opacity: level ? 1 : 0,
        transform: `translate(-50%, ${level ? 0 : 16}px)`,
        transition: 'opacity .3s ease, transform .35s cubic-bezier(.2,.9,.25,1.1)',
      }}>
      <style>{`
        .kb-slow-pill { bottom: calc(env(safe-area-inset-bottom, 0px) + 96px + var(--ad-banner-h, 0px)); }
        @media (min-width: 1024px) { .kb-slow-pill { bottom: 28px; } }
        @keyframes sp-fly { 0%,100% { transform: translateY(0) rotate(-4deg) } 50% { transform: translateY(-3px) rotate(4deg) } }
        @keyframes sp-flap { 0%,100% { transform: scaleY(1) } 50% { transform: scaleY(-.6) } }
        @keyframes sp-bar { from { transform: translateX(-100%) } to { transform: translateX(260%) } }
      `}</style>
      {level > 0 && (
        <div className="relative overflow-hidden flex items-center gap-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl text-white pl-3 pr-4 py-2.5 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.55)] font-inter">
          <span className="w-9 h-9 rounded-xl bg-kb-500/20 flex items-center justify-center shrink-0">
            <svg width="22" height="18" viewBox="0 0 40 30" style={{ animation: 'sp-fly 1.4s ease-in-out infinite' }}>
              <path d="M20 16L6 3l13 12z" fill="#FFB07A" style={{ transformOrigin: '20px 16px', animation: 'sp-flap .5s ease-in-out infinite' }} />
              <ellipse cx="20" cy="19" rx="10" ry="6.5" fill="#FF6B0A" />
              <circle cx="28" cy="15" r="4.5" fill="#FF6B0A" />
              <path d="M32 14l5 1.3-5 1.2z" fill="#C24D00" />
              <circle cx="29" cy="14" r="1" fill="#fff" />
              <path d="M10 19L2 25l5-6-5-6z" fill="#E85D00" />
            </svg>
          </span>
          <LoadingQuotes key={level} delay={0} every={3200} quotes={level === 2 ? SLOW_QUOTES : LOADING_QUOTES}
            className="flex-1 min-w-0 text-[13px] leading-snug font-medium text-slate-100" />
          <span className="absolute left-0 bottom-0 h-[2px] w-2/5 bg-gradient-to-r from-transparent via-kb-500 to-transparent"
            style={{ animation: 'sp-bar 1.6s ease-in-out infinite' }} />
        </div>
      )}
    </div>
  );
}
