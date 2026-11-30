import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, KeyRound, Package, ChevronRight, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import OtpVerifyModal from './OtpVerifyModal';
import HandoverCodeCard from './HandoverCodeCard';
import { m } from './mobile/styles';
import TripStatus from './TripStatus';

const STEPS = ['Deal agreed', 'Pickup', 'Delivery', 'Complete'];
const stepIndex = { accepted: 1, picked: 2, in_transit: 2, delivered: 3, completed: 4 };

// The agreed parcel pinned at the top of a chat: where the order is, and the one
// thing each person does next. Pickup and delivery are confirmed in person with a
// one-time code made inside the app, so the code UI lives right here.
export default function DealPanel({ parcel, meId, onChanged, variant = 'chat' }) {
  const navigate = useNavigate();
  const [modal, setModal] = useState(null); // 'pickup' | 'delivery'
  const [busy, setBusy] = useState(false);

  const senderId = String(parcel.userId?._id || parcel.userId);
  const iAmSender = senderId === String(meId);
  const current = stepIndex[parcel.status] ?? 1;
  const partner = iAmSender ? parcel.travelerId : parcel.userId;
  const partnerName = partner?.name?.split(' ')[0] || 'them';
  const partnerId = String(partner?._id || '');

  const confirmReceipt = async () => {
    setBusy(true);
    try {
      await api.post(`/parcels/${parcel._id}/confirm-receipt`);
      toast.success('Delivery complete');
      onChanged?.();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not confirm'); }
    finally { setBusy(false); }
  };

  const cancelDeal = async () => {
    if (!confirm(`Cancel this deal with ${partnerName}? The parcel will be open to other travellers again.`)) return;
    setBusy(true);
    try {
      await api.post(`/parcels/${parcel._id}/cancel-deal`);
      toast.success('Deal cancelled');
      onChanged?.();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not cancel'); }
    finally { setBusy(false); }
  };

  // What this person should do now
  let hint = '';
  let action = null;
  const verifyBtn = (type, label) => (
    <button type="button" onClick={() => setModal(type)} className={`${m.btnPrimary} w-full h-11 mt-3`}>
      <KeyRound size={16} /> {label}
    </button>
  );
  if (parcel.status === 'accepted') {
    if (iAmSender) hint = `When you meet ${partnerName}, show them the pickup code below. They enter it to confirm they have the parcel.`;
    else { hint = `When you meet ${partnerName}, tap below. A code goes to ${partnerName}; they read it out and you enter it.`; action = verifyBtn('pickup', 'Verify pickup code'); }
  } else if (parcel.status === 'picked' || parcel.status === 'in_transit') {
    if (iAmSender) hint = 'When the parcel reaches its destination, show the delivery code below to the person receiving it. They give it to the traveller.';
    else { hint = `When you hand the parcel over, tap below. The code goes to ${partnerName}, who gives it to the receiver to read out.`; action = verifyBtn('delivery', 'Verify delivery code'); }
  } else if (parcel.status === 'delivered') {
    if (iAmSender) { hint = 'The traveller marked this delivered. Confirm you received it to complete the order.'; action = (
      <button type="button" onClick={confirmReceipt} disabled={busy} className={`${m.btnPrimary} w-full h-11 mt-3`}><Check size={16} /> {busy ? 'Confirming…' : 'Confirm received'}</button>
    ); }
    else hint = `Waiting for ${partnerName} to confirm they received the parcel.`;
  }

  const codeType = parcel.status === 'accepted' ? 'pickup' : 'delivery';
  return (
    <div className={variant === 'card'
      ? 'bg-white border border-slate-200 rounded-2xl p-4'
      : 'bg-white border-b border-slate-200 px-4 py-3 shrink-0 max-h-[46dvh] overflow-y-auto'}>
      <button type="button" onClick={() => navigate('/my-parcels')} className="w-full flex items-center gap-3 text-left">
        <span className="w-9 h-9 rounded-lg bg-kb-50 text-kb-600 flex items-center justify-center shrink-0"><Package size={17} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14px] font-semibold text-slate-900 truncate">{parcel.fromCity} → {parcel.toCity}</span>
          <span className="block text-xs text-slate-500 truncate">
            {parcel.weight} kg{parcel.offeredPrice ? ` · ₹${parcel.offeredPrice} agreed` : ' · price not agreed yet'} · you are {iAmSender ? 'sending' : 'carrying'}
          </span>
        </span>
        <ChevronRight size={18} className="text-slate-300 shrink-0" />
      </button>

      {parcel.status !== 'open' && (
        <ol className="mt-3 flex items-center gap-1.5" aria-label="Order progress">
          {STEPS.map((label, i) => {
            const done = i < current, now = i === current;
            return (
              <li key={label} className="flex-1 min-w-0">
                <span className={`block h-1 rounded-full ${done || now ? 'bg-kb-500' : 'bg-slate-200'}`} />
                <span className={`block mt-1 text-[11px] font-semibold truncate ${now ? 'text-slate-900' : done ? 'text-slate-500' : 'text-slate-400'}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      )}

      {hint && <p className="mt-3 text-[13px] text-slate-600 leading-relaxed">{hint}</p>}
      <TripStatus key={`${parcel._id}-${(parcel.tracking || []).length}`} parcel={parcel} iAmSender={iAmSender} onChanged={onChanged} />
      {iAmSender && ['accepted', 'picked', 'in_transit'].includes(parcel.status) && (
        <div className="mt-3"><HandoverCodeCard key={codeType} parcel={parcel} type={codeType} /></div>
      )}
      {action}
      {parcel.status === 'accepted' && (
        <button type="button" onClick={cancelDeal} disabled={busy} className="mt-3 text-[13px] font-semibold text-slate-500 underline underline-offset-2 disabled:opacity-50">
          Cancel this deal
        </button>
      )}

      {variant === 'card' && partnerId && (
        <button type="button" onClick={() => navigate(`/chat/${partnerId}`)} className="mt-3 w-full h-11 rounded-xl border border-slate-200 bg-white active:bg-slate-50 text-[14px] font-semibold text-slate-800 inline-flex items-center justify-center gap-2">
          <MessageCircle size={16} /> Chat with {partnerName}
        </button>
      )}

      {modal && (
        <OtpVerifyModal parcel={parcel} type={modal} onClose={() => setModal(null)} onSuccess={() => onChanged?.()} />
      )}
    </div>
  );
}
