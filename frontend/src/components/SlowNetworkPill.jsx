import { useEffect, useState } from 'react';
import { onSlowNetwork } from '../lib/api';
import { LOADING_QUOTES, SLOW_QUOTES } from '../lib/loadingQuotes';
import LoadingQuotes from './LoadingQuotes';
import Pigeon from './Pigeon';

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
        @keyframes sp-bar { from { transform: translateX(-100%) } to { transform: translateX(260%) } }
      `}</style>
      {level > 0 && (
        <div className="relative overflow-hidden flex items-center gap-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl text-white pl-3 pr-4 py-2.5 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.55)] font-inter">
          <span className="w-11 h-10 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
<Pigeon size={34} shadow={false} parcel={false} />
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
