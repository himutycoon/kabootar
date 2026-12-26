import { lazy, Suspense, useEffect, useState } from 'react';

const AssistantChat = lazy(() => import('./AssistantChat'));
const HINT_KEY = 'kabu_hint_seen';

// The Kabu AI mark: Kabutar's feather K inside a slowly turning colour ring, with a small AI tag
export function KabuMark({ size = 56, ring = 3, spin = true, badge = true }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span aria-hidden="true" className="absolute inset-0 rounded-full"
        style={{
          background: 'conic-gradient(from 0deg, #FF6B0A, #FFB020, #FF4D8D, #8B5CF6, #3B82F6, #FF6B0A)',
          animation: spin ? 'kabuSpin 4s linear infinite' : 'none',
        }} />
      <span className="absolute rounded-full bg-white" style={{ inset: ring }} />
      <img src="/brand/logo-128.png" alt="" draggable="false" className="absolute rounded-full object-cover"
        style={{ inset: ring + 2, width: size - (ring + 2) * 2, height: size - (ring + 2) * 2 }} />
      {badge && (
        <span className="absolute -top-0.5 -right-1 px-1 rounded-md bg-slate-900 text-white font-bold leading-none ring-2 ring-white"
          style={{ fontSize: Math.max(8, size * 0.17), paddingTop: 2, paddingBottom: 2 }}>AI</span>
      )}
    </span>
  );
}

// Floating Kabu AI bubble (like WhatsApp's Meta AI). Sits above the bottom navigation on mobile.
// hideButton hides only the floating button (e.g. while the keyboard is open on another field); an open chat stays open
// showAfterScroll: keep the button hidden until the page is scrolled this far (so it doesn't sit on the hero's buttons)
// top: sit in the top-left corner instead (screens whose main buttons are at the bottom, e.g. login)
export default function AssistantBubble({ context = 'home', desktop = false, hideButton = false, lifted = false, showAfterScroll = 0, top = false }) {
  const [open, setOpen] = useState(false);
  const [scrolledEnough, setScrolledEnough] = useState(() => !showAfterScroll || window.scrollY > showAfterScroll);
  useEffect(() => {
    if (!showAfterScroll) return undefined;
    const onScroll = () => setScrolledEnough(window.scrollY > showAfterScroll);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showAfterScroll]);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    let seen = true;
    try { seen = !!localStorage.getItem(HINT_KEY); } catch { /* storage unavailable */ }
    if (seen) return undefined;
    const show = setTimeout(() => setHint(true), 1200);
    const hide = setTimeout(() => { setHint(false); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ } }, 7000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);

  const launch = () => {
    setHint(false);
    try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ }
    setOpen(true);
  };

  return (
    <>
      {!open && !hideButton && scrolledEnough && (
        // Mobile: above the bottom nav and, in the app, above the AdMob banner (--ad-banner-h)
        <div className={`fixed z-30 flex items-center gap-2 ${top ? 'left-4 flex-row-reverse' : 'right-4'}`}
          style={top
            ? { top: 'calc(env(safe-area-inset-top,0px) + 14px)' }
            : { bottom: desktop ? 28 : lifted ? 'calc(env(safe-area-inset-bottom,0px) + 20px)' : 'calc(env(safe-area-inset-bottom,0px) + 80px + var(--ad-banner-h, 0px))' }}>
          {hint && (
            <button type="button" onClick={launch}
              className={`animate-fade-in px-3 py-2 rounded-2xl ${top ? 'rounded-tl-md' : 'rounded-br-md'} bg-white shadow-lg border border-slate-100 text-left`}>
              <span className="block text-[13px] font-semibold text-slate-900">Hi, I'm Kabu</span>
              <span className="block text-[11.5px] text-slate-500">Ask me anything about Kabutar</span>
            </button>
          )}
          <button type="button" onClick={launch} aria-label="Ask Kabu AI"
            className="rounded-full shadow-[0_10px_24px_-8px_rgba(234,88,12,0.55)] active:scale-95 transition-transform">
            <KabuMark size={top ? 44 : desktop ? 60 : 56} />
          </button>
        </div>
      )}
      {open && <Suspense fallback={null}><AssistantChat context={context} onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}
