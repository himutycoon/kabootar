import { useRef, useState } from 'react';
import { Toaster, toast, resolveValue } from 'react-hot-toast';
import {
  Check, AlertCircle, Info, MessageCircle, Package, Send, ShieldCheck, Bell, Star, KeyRound, X,
} from 'lucide-react';
import { getPushToastMeta, openFromPush } from '../lib/pushNotifications';

// Emoji are dropped so every message matches the rest of the app's design
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]|\u{FE0F}|\u{200D}|\u{20E3}/gu;
const clean = (s) => String(s).replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/^\s+|\s+$/g, '');

// Icon by notification type (for alerts that arrive while the app is open)
const TYPE_ICON = {
  message: MessageCircle,
  parcel: Package, parcel_accepted: Package, parcel_request: Package, parcel_cancelled: Package,
  delivered: Package, delivery_confirmed: Package, awaiting_confirmation: Package, pickup_confirmed: Package,
  new_trip: Send, route_alert: Send, trip_update: Send,
  kyc: ShieldCheck, review_prompt: Star, pickup_code: KeyRound, delivery_code: KeyRound,
};

const TONES = {
  success: { Icon: Check,       tile: 'from-emerald-400 to-emerald-600', bar: 'bg-emerald-500' },
  error:   { Icon: AlertCircle, tile: 'from-rose-400 to-red-600',        bar: 'bg-red-500' },
  info:    { Icon: Info,        tile: 'from-slate-500 to-slate-700',     bar: 'bg-slate-400' },
  alert:   { Icon: Bell,        tile: 'from-[#FF9A52] to-kb-500',        bar: 'bg-kb-500' },
};

const TOAST_CSS = `
@keyframes kt-bar { from { transform: scaleX(1) } to { transform: scaleX(0) } }
@keyframes kt-ring { 0% { transform: rotate(0) } 20% { transform: rotate(14deg) } 40% { transform: rotate(-12deg) } 60% { transform: rotate(8deg) } 80% { transform: rotate(-4deg) } 100% { transform: rotate(0) } }
@media (prefers-reduced-motion: reduce) { .kt-ring { animation: none !important } }`;

// One card for every in-app message. Alerts (pushes that arrive while the app is open) get a
// "Kabutar · now" header and open their screen on tap; everything shows a countdown bar, goes by
// itself after a few seconds and can be swiped away sideways.
function AppToast({ t }) {
  const push = getPushToastMeta(t.id);
  const raw = clean(resolveValue(t.message, t));
  const [first, ...rest] = raw.split('\n');
  const body = rest.join(' ').trim();
  const hasTitle = !!body;
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);

  const tone = t.type === 'success' ? TONES.success : t.type === 'error' ? TONES.error : push ? TONES.alert : TONES.info;
  const Icon = push ? (TYPE_ICON[push.type] || Bell) : tone.Icon;

  const onTap = () => {
    if (Math.abs(dx) > 6) return;
    toast.dismiss(t.id);
    if (push) openFromPush(push);
  };
  const onDown = (e) => { drag.current = { x: e.clientX, id: e.pointerId }; setDragging(true); };
  const onMove = (e) => { if (drag.current) setDx(e.clientX - drag.current.x); };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    if (Math.abs(dx) > 70) toast.dismiss(t.id);
    else setTimeout(() => setDx(0), 0);
  };

  const shown = t.visible && Math.abs(dx) <= 70;
  return (
    <div
      role={t.type === 'error' ? 'alert' : 'status'}
      onClick={onTap}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      className={`pointer-events-auto relative overflow-hidden w-[min(94vw,400px)] bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-[20px] font-inter touch-pan-y select-none ${push ? 'cursor-pointer' : ''}`}
      style={{
        boxShadow: '0 18px 40px -12px rgba(15,23,42,0.28), 0 3px 8px rgba(15,23,42,0.06)',
        opacity: shown ? 1 - Math.min(0.6, Math.abs(dx) / 200) : 0,
        transform: t.visible
          ? `translateX(${dx}px) rotate(${dx / 40}deg)`
          : `translateY(-14px) scale(0.96)`,
        transition: dragging ? 'none' : 'opacity 200ms ease, transform 280ms cubic-bezier(.2,.9,.25,1.15)',
      }}>
      <style>{TOAST_CSS}</style>
      <div className="flex items-start gap-3 px-3.5 pt-3 pb-3.5">
        <span className={`w-10 h-10 rounded-[13px] bg-gradient-to-br ${tone.tile} text-white flex items-center justify-center shrink-0 shadow-[0_6px_14px_-6px_rgba(15,23,42,0.45)]`}>
          {t.type === 'loading'
            ? <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
            : <Icon size={18} strokeWidth={2.4} className={push ? 'kt-ring' : ''} style={push ? { animation: 'kt-ring .9s ease .15s' } : undefined} />}
        </span>
        <span className="flex-1 min-w-0">
          {push && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] uppercase text-slate-400">
              Kabutar <span className="w-0.5 h-0.5 rounded-full bg-slate-300" /> <span className="normal-case tracking-normal font-medium">now</span>
            </span>
          )}
          <span className={`block text-[14.5px] leading-snug text-slate-900 ${hasTitle || push ? 'font-semibold' : 'font-medium'} ${push ? 'mt-0.5' : 'pt-0.5'}`}>{first}</span>
          {hasTitle && <span className="block mt-0.5 text-[13px] leading-snug text-slate-500 line-clamp-2">{body}</span>}
          {push && <span className="block mt-1.5 text-[12px] font-semibold text-kb-600">Tap to open</span>}
        </span>
        <button type="button" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); toast.dismiss(t.id); }}
          className="w-7 h-7 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 active:bg-slate-100 shrink-0">
          <X size={15} />
        </button>
      </div>
      {t.type !== 'loading' && Number.isFinite(t.duration) && (
        <span className={`absolute left-0 right-0 bottom-0 h-[3px] origin-left ${tone.bar} opacity-70`}
          style={{ animation: `kt-bar ${t.duration}ms linear forwards` }} />
      )}
    </div>
  );
}

export default function AppToaster() {
  return (
    <Toaster
      position="top-center"
      gutter={8}
      containerStyle={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
      toastOptions={{ duration: 3500, success: { duration: 3000 }, error: { duration: 4500 } }}>
      {(t) => <AppToast t={t} />}
    </Toaster>
  );
}
