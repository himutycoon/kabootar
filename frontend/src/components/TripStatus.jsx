import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plane, MapPin, Truck, Check } from 'lucide-react';
import api from '../lib/api';

const STAGES = [
  { key: 'departed', label: 'Departed', icon: Plane, action: (p) => `I've left ${p.fromCity}` },
  { key: 'reached', label: 'Reached city', icon: MapPin, action: (p) => `I've reached ${p.toCity}` },
  { key: 'out_for_delivery', label: 'Out for delivery', icon: Truck, action: () => "I'm on the way to hand it over" },
];
const time = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// Live status between pickup and delivery. The traveller taps the next step, the sender sees it.
export default function TripStatus({ parcel, iAmSender, onChanged }) {
  const [tracking, setTracking] = useState(parcel.tracking || []);
  const [busy, setBusy] = useState(false);
  if (!['picked', 'in_transit'].includes(parcel.status)) return null;

  const doneAt = Object.fromEntries(tracking.map(t => [t.stage, t.at]));
  const lastIdx = Math.max(-1, ...tracking.map(t => STAGES.findIndex(s => s.key === t.stage)));
  const next = STAGES[lastIdx + 1];
  if (iAmSender && !tracking.length) return null;

  const share = async (stage) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/parcels/${parcel._id}/tracking`, { stage });
      setTracking(data.tracking);
      toast.success('Sender updated');
      onChanged?.();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not update'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3">
      <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Trip status</p>
      <ol className="mt-2 space-y-2">
        {STAGES.map((s, i) => {
          const done = !!doneAt[s.key] || i <= lastIdx;
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex items-center gap-2.5">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-orange-500 text-white' : 'bg-white border border-slate-200 text-slate-400'}`}>
                {done ? <Check size={14} /> : <Icon size={14} />}
              </span>
              <span className={`flex-1 text-[13px] ${done ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>{s.label}</span>
              {doneAt[s.key] && <span className="text-[12px] text-slate-500">{time(doneAt[s.key])}</span>}
            </li>
          );
        })}
      </ol>
      {!iAmSender && next && (
        <button type="button" onClick={() => share(next.key)} disabled={busy}
          className="mt-3 w-full h-10 rounded-lg bg-white border border-orange-200 text-[14px] font-semibold text-orange-600 inline-flex items-center justify-center gap-2 disabled:opacity-60">
          <next.icon size={15} /> {busy ? 'Updating…' : next.action(parcel)}
        </button>
      )}
    </div>
  );
}
