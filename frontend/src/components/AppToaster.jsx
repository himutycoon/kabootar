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
  success: { Icon: Check,       badge: 'bg-emerald-50 text-emerald-600' },
  error:   { Icon: AlertCircle, badge: 'bg-red-50 text-red-600' },
  info:    { Icon: Info,        badge: 'bg-kb-50 text-kb-600' },
  alert:   { Icon: Bell,        badge: 'bg-kb-50 text-kb-600' },
};

function AppToast({ t }) {
  const push = getPushToastMeta(t.id);
  const raw = clean(resolveValue(t.message, t));
  const [first, ...rest] = raw.split('\n');
  const body = rest.join(' ').trim();
  const hasTitle = !!body;

  let tone = t.type === 'success' ? TONES.success : t.type === 'error' ? TONES.error : push ? TONES.alert : TONES.info;
  let Icon = tone.Icon;
  if (push) Icon = TYPE_ICON[push.type] || Bell;

  const onTap = () => {
    toast.dismiss(t.id);
    if (push) openFromPush(push);
  };

  return (
    <div
      role={t.type === 'error' ? 'alert' : 'status'}
      onClick={onTap}
      className={`pointer-events-auto flex items-start gap-3 w-[min(92vw,380px)] bg-white border border-slate-200 rounded-2xl px-3.5 py-3 font-inter ${push ? 'cursor-pointer active:bg-slate-50' : ''}`}
      style={{
        boxShadow: '0 10px 30px rgba(15,23,42,0.14), 0 2px 6px rgba(15,23,42,0.06)',
        opacity: t.visible ? 1 : 0,
        transform: t.visible ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.98)',
        transition: 'opacity 180ms ease, transform 220ms cubic-bezier(.2,.8,.2,1)',
      }}>
      <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${tone.badge}`}>
        {t.type === 'loading'
          ? <span className="w-4 h-4 rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" />
          : <Icon size={16} strokeWidth={2.4} />}
      </span>
      <span className="flex-1 min-w-0 pt-0.5">
        <span className={`block text-[14px] leading-snug text-slate-900 ${hasTitle ? 'font-semibold' : 'font-medium'}`}>{first}</span>
        {hasTitle && <span className="block mt-0.5 text-[13px] leading-snug text-slate-500 line-clamp-3">{body}</span>}
      </span>
      <button type="button" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); toast.dismiss(t.id); }}
        className="w-7 h-7 -mr-1 -mt-0.5 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-100 shrink-0">
        <X size={15} />
      </button>
    </div>
  );
}

export default function AppToaster() {
  return (
    <Toaster
      position="top-center"
      gutter={8}
      containerStyle={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
      toastOptions={{ duration: 3500, success: { duration: 3000 }, error: { duration: 5000 } }}>
      {(t) => <AppToast t={t} />}
    </Toaster>
  );
}
