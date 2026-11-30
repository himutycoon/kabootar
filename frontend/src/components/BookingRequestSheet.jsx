import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Package, Plus, Send } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { cityKey } from '../lib/cityKey';
import { formatTripDatesLong } from '../lib/tripDates';
import usePriceSuggestion from '../hooks/usePriceSuggestion';
import { Sheet, Field } from './mobile/ui';
import { m } from './mobile/styles';
import PriceHint from './PriceHint';
import PostParcelModal from './PostParcelModal';

const sameRoute = (p, t) => cityKey(p.fromCity) === cityKey(t.fromCity) && cityKey(p.toCity) === cityKey(t.toCity);

// One tap from a trip: pick your parcel on this route, set a price, and the traveller gets a
// booking request they can accept in chat.
export default function BookingRequestSheet({ trip, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [parcels, setParcels] = useState(null);
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [posting, setPosting] = useState(false);
  const traveller = trip.userId || {};
  const firstName = traveller.name?.split(' ')[0] || 'the traveller';

  useEffect(() => {
    api.get('/parcels/my').then(r => {
      const mine = (r.data.parcels || []).filter(p => p.status === 'open' && String(p.userId?._id || p.userId) === String(user?._id) && sameRoute(p, trip));
      setParcels(mine);
      if (mine.length) { setSelected(mine[0]); if (mine[0].offeredPrice) setAmount(String(mine[0].offeredPrice)); }
    }).catch(() => setParcels([]));
  }, [trip, user?._id]);

  const suggestion = usePriceSuggestion(trip.fromCity, trip.toCity, selected?.weight);
  const tooHeavy = selected && selected.weight > trip.availableWeight;
  const pick = (p) => { setSelected(p); setAmount(p.offeredPrice ? String(p.offeredPrice) : ''); };

  const send = async () => {
    if (!selected || !(Number(amount) > 0)) return;
    setSending(true);
    try {
      const { data } = await api.post(`/chat/request-trip/${trip._id}`, { parcelId: selected._id, amount: Number(amount) });
      toast.success(`Request sent to ${firstName}`);
      onClose();
      navigate(`/chat/${data.travellerId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send the request');
    } finally { setSending(false); }
  };

  if (posting) {
    return (
      <PostParcelModal initialData={{ fromCity: trip.fromCity, toCity: trip.toCity }}
        onClose={() => setPosting(false)}
        onSuccess={(parcel) => { setPosting(false); setParcels(prev => [parcel, ...(prev || [])]); pick(parcel); }} />
    );
  }

  return (
    <Sheet title="Request to send" onClose={onClose}
      footer={parcels?.length ? (
        <button type="button" onClick={send} disabled={sending || !selected || !(Number(amount) > 0) || tooHeavy} className={`${m.btnPrimary} w-full`}>
          <Send size={16} /> {sending ? 'Sending…' : `Send request${Number(amount) > 0 ? ` · ₹${Number(amount)}` : ''}`}
        </button>
      ) : null}>
      <div className="space-y-5">
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <p className="text-[15px] font-semibold text-slate-900">{trip.fromCity} → {trip.toCity}</p>
          <p className="text-[13px] text-slate-500 mt-0.5">{traveller.name || 'Traveller'} · {formatTripDatesLong(trip)} · {trip.availableWeight} kg space</p>
        </div>

        {parcels === null ? <p className="text-[14px] text-slate-500">Loading your parcels…</p> : parcels.length === 0 ? (
          <div className="text-center py-2">
            <span className="mx-auto w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center"><Package size={22} /></span>
            <p className="mt-3 text-[15px] font-semibold text-slate-900">No open parcel on this route</p>
            <p className="mt-1 text-[13px] text-slate-500">Post what you want to send from {trip.fromCity} to {trip.toCity}, then send the request.</p>
            <button type="button" onClick={() => setPosting(true)} className={`${m.btnPrimary} w-full mt-4`}><Plus size={16} /> Post a parcel for this route</button>
          </div>
        ) : (
          <>
            <Field label="Which parcel?">
              <div className="space-y-2">
                {parcels.map(p => (
                  <button key={p._id} type="button" onClick={() => pick(p)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left ${selected?._id === p._id ? 'border-orange-400 bg-orange-50/60 ring-2 ring-orange-100' : 'border-slate-200 bg-white'}`}>
                    <span className="w-9 h-9 rounded-lg bg-white border border-slate-100 text-orange-500 flex items-center justify-center shrink-0"><Package size={17} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-semibold text-slate-900 truncate">{p.weight} kg · {p.itemType}</span>
                      <span className="block text-[12px] text-slate-500 truncate">{p.description}</span>
                    </span>
                    <span className={`w-5 h-5 rounded-full border-2 shrink-0 ${selected?._id === p._id ? 'border-orange-500 bg-orange-500 shadow-[inset_0_0_0_3px_white]' : 'border-slate-300'}`} />
                  </button>
                ))}
                <button type="button" onClick={() => setPosting(true)} className="text-[13px] font-semibold text-orange-600 inline-flex items-center gap-1"><Plus size={14} /> Post another parcel</button>
              </div>
            </Field>
            {tooHeavy && <p className="text-[13px] text-red-600">This parcel is {selected.weight} kg, but {firstName} has {trip.availableWeight} kg of space.</p>}
            <Field label="Your price" hint={`${firstName} can accept it or reply with a different price in chat.`}>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-slate-400">₹</span>
                <input className={`${m.input} pl-8`} type="number" inputMode="numeric" min="1" placeholder="e.g. 300"
                  value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 6))} />
              </div>
            </Field>
            <PriceHint suggestion={suggestion} current={amount} onUse={v => setAmount(String(v))} />
          </>
        )}
      </div>
    </Sheet>
  );
}
