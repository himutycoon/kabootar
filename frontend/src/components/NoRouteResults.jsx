import { useMemo, useState } from 'react';
import { BellRing, Check, Package, Send, MessageCircle, ArrowRight, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../hooks/useAuthGate';
import { CITY_COORDS } from '../lib/cityCoords';
import { cityKey } from '../lib/cityKey';
import PostTripModal from './PostTripModal';
import PostParcelModal from './PostParcelModal';

// Shown when a route search finds nothing. Instead of a dead end it offers what to do next:
// post for this route (pre-filled), get an alert when someone does, try nearby cities, widen the
// search, or ask friends on WhatsApp. kind: 'trips' (looking for travellers) | 'parcels'.

const COORDS = Object.fromEntries(Object.entries(CITY_COORDS).map(([name, c]) => [cityKey(name), { name, ...c }]));
const km = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
function nearby(city, n = 2, maxKm = 160) {
  const here = COORDS[cityKey(city)];
  if (!here) return [];
  return Object.values(COORDS)
    .filter((c) => c.name !== here.name)
    .map((c) => ({ name: c.name, d: km(here, c) }))
    .filter((c) => c.d <= maxKm)
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
}

export default function NoRouteResults({ kind = 'trips', from = '', to = '', onSearch }) {
  const { user } = useAuth();
  const authGate = useAuthGate();
  const [posting, setPosting] = useState(false);
  const [alertOn, setAlertOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const trips = kind === 'trips';
  const f = from.trim(), t = to.trim();
  const both = f && t;
  const route = both ? `${f} → ${t}` : f ? `from ${f}` : `to ${t}`;

  const alternatives = useMemo(() => {
    const out = [];
    nearby(f).forEach((c) => out.push({ from: c.name, to: t, d: c.d }));
    nearby(t).forEach((c) => out.push({ from: f, to: c.name, d: c.d }));
    return out.filter((a) => a.from || a.to).sort((a, b) => a.d - b.d).slice(0, 3);
  }, [f, t]);

  const saveAlert = () => authGate(async () => {
    setBusy(true);
    try {
      await api.post('/route-alerts', { kind, fromCity: f, toCity: t });
      setAlertOn(true);
      toast.success(`Alert on. We'll tell you when ${trips ? 'a traveller' : 'a parcel request'} is posted for ${f} → ${t}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save the alert");
    } finally { setBusy(false); }
  });

  const shareText = trips
    ? `Is anyone travelling ${both ? `from ${f} to ${t}` : route}? I need a parcel carried. Travellers earn on Kabutar:`
    : `Travelling ${both ? `from ${f} to ${t}` : route}? Post your trip on Kabutar and earn by carrying parcels:`;
  const shareUrl = `https://www.kabutar.in/${trips ? 'trips' : 'parcels'}?${new URLSearchParams({ ...(f && { from: f }), ...(t && { to: t }) })}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;

  const PostIcon = trips ? Package : Send;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <style>{`
        @keyframes nr-dash { to { stroke-dashoffset: -24 } }
        @keyframes nr-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
        @keyframes nr-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        .nr-in > * { animation: nr-in .45s cubic-bezier(.2,.8,.2,1) both }
        .nr-in > *:nth-child(2) { animation-delay: .06s } .nr-in > *:nth-child(3) { animation-delay: .12s }
        .nr-in > *:nth-child(4) { animation-delay: .18s } .nr-in > *:nth-child(5) { animation-delay: .24s }
        @media (prefers-reduced-motion: reduce) { .nr-in > *, .nr-anim { animation: none !important } }
      `}</style>

      {/* route illustration */}
      <div className="relative bg-gradient-to-b from-kb-50 to-white px-5 pt-6 pb-2">
        <svg viewBox="0 0 300 70" className="w-full max-w-[300px] h-[70px] mx-auto block" aria-hidden="true">
          <path d="M30 52 Q150 -8 270 52" fill="none" stroke="#FFB07A" strokeWidth="2.5" strokeDasharray="6 6" strokeLinecap="round"
            className="nr-anim" style={{ animation: 'nr-dash 1.4s linear infinite' }} />
          <circle cx="30" cy="52" r="7" fill="#FF6B0A" /><circle cx="30" cy="52" r="3" fill="#fff" />
          <circle cx="270" cy="52" r="7" fill="#0F172A" /><circle cx="270" cy="52" r="3" fill="#fff" />
          <g className="nr-anim" style={{ animation: 'nr-bob 2.4s ease-in-out infinite', transformBox: 'fill-box' }}>
            <rect x="138" y="10" width="24" height="20" rx="4" fill="#fff" stroke="#FF6B0A" strokeWidth="2" />
            <path d="M150 10v20M138 18h24" stroke="#FFB07A" strokeWidth="1.6" />
            <text x="150" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#FF6B0A" fontFamily="Inter, sans-serif">?</text>
          </g>
        </svg>
        <div className="flex justify-between max-w-[300px] mx-auto -mt-1 text-[12px] font-semibold text-slate-600">
          <span className="truncate max-w-[45%]">{f || 'Anywhere'}</span>
          <span className="truncate max-w-[45%] text-right">{t || 'Anywhere'}</span>
        </div>
      </div>

      <div className="nr-in px-5 pb-5 pt-3 text-center">
        <div>
          <h3 className="text-[17px] font-semibold text-slate-900 tracking-[-0.01em]">
            No {trips ? 'travellers' : 'parcel requests'} {route} yet
          </h3>
          <p className="mt-1 text-[13.5px] text-slate-500 leading-relaxed max-w-sm mx-auto">
            {trips
              ? 'New trips are posted every day. Here’s how to still get your parcel moving:'
              : 'New requests come in every day. Here’s how to still earn on this trip:'}
          </p>
        </div>

        {/* 1. post for this route */}
        <div className="mt-4">
          <button type="button" onClick={() => authGate(() => setPosting(true))}
            className="w-full flex items-center gap-3 text-left rounded-xl bg-kb-500 hover:bg-kb-600 active:scale-[0.99] text-white px-4 py-3 transition shadow-[0_8px_24px_-10px_rgba(255,107,10,0.8)]">
            <span className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center shrink-0"><PostIcon size={18} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14.5px] font-semibold">{trips ? 'Post a parcel request' : 'Post your trip'}{both ? ` for ${f} → ${t}` : ''}</span>
              <span className="block text-[12.5px] text-white/85">
                {trips ? 'Travellers on this route can find you and offer to carry it' : 'Senders on this route can find you and send requests'}
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0" />
          </button>
        </div>

        {/* 2. alert + share */}
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {both ? (
            <button type="button" onClick={saveAlert} disabled={busy || alertOn}
              className={`flex items-center justify-center gap-1.5 h-11 rounded-xl border text-[13.5px] font-semibold transition disabled:pointer-events-none ${alertOn ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-50'}`}>
              {alertOn ? <Check size={15} /> : <BellRing size={15} className="text-kb-500" />}
              {alertOn ? 'Alert on' : user ? 'Alert me' : 'Get alerts'}
            </button>
          ) : (
            <button type="button" onClick={() => onSearch?.({ from: '', to: '', date: '' })}
              className="flex items-center justify-center gap-1.5 h-11 rounded-xl border border-slate-200 bg-white text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50">
              <Sparkles size={15} className="text-kb-500" /> See all routes
            </button>
          )}
          <a href={waHref} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 h-11 rounded-xl border border-slate-200 bg-white text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50 active:bg-slate-50">
            <MessageCircle size={15} className="text-emerald-600" /> Ask on WhatsApp
          </a>
        </div>

        {/* 3. nearby / wider */}
        {(alternatives.length > 0 || both) && (
          <div className="mt-5 text-left">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-2">Try nearby</p>
            <div className="flex flex-wrap gap-2">
              {alternatives.map((a) => (
                <button key={`${a.from}|${a.to}`} type="button" onClick={() => onSearch?.({ from: a.from, to: a.to, date: '' })}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-slate-50 border border-slate-200 text-[13px] font-medium text-slate-700 hover:border-kb-300 hover:bg-kb-50 active:bg-kb-50">
                  {a.from || 'Any'} <ArrowRight size={12} className="text-slate-400" /> {a.to || 'Any'}
                </button>
              ))}
              {both && (
                <button type="button" onClick={() => onSearch?.({ from: f, to: '', date: '' })}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-slate-50 border border-slate-200 text-[13px] font-medium text-slate-700 hover:border-kb-300 hover:bg-kb-50 active:bg-kb-50">
                  Everything from {f}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {posting && (trips
        ? <PostParcelModal initialData={{ fromCity: f, toCity: t }} onClose={() => setPosting(false)} onSuccess={() => setPosting(false)} />
        : <PostTripModal initialData={{ fromCity: f, toCity: t }} onClose={() => setPosting(false)} onSuccess={() => setPosting(false)} />)}
    </div>
  );
}
