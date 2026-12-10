import { useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../hooks/useAuthGate';
import { MapPin, Trash2, MessageCircle, Star,
         Train, Plane, Bus, Car, CheckCircle, Clock, Edit2, Send, Share2 } from 'lucide-react';
import TravelerProfileModal from './TravelerProfileModal';
import TripDetailModal from './TripDetailModal';
import BookingRequestSheet from './BookingRequestSheet';
import { formatTripDatesLong } from '../lib/tripDates';
import { VerifiedOrBadges } from './Badges';
import WorkBadge from './WorkBadge';

const ShareCardSheet = lazy(() => import('./ShareCardSheet'));
const TRANSPORT_ICONS  = { train: Train, flight: Plane, bus: Bus, car: Car };
const TRANSPORT_EMOJI  = { train: '🚂', flight: '✈️', bus: '🚌', car: '🚗' };
const TRANSPORT_LABELS = { train: 'Train', flight: 'Flight', bus: 'Bus', car: 'Car' };

// Shown when the traveller shared a PNR, train or flight number (senders can check it themselves)
function TicketBadge({ trip, size = 'md' }) {
  // The train itself is shown on its own line (TrainLine); here only flag a shared PNR
  const label = trip.trainNumber ? (trip.pnrNumber ? 'PNR shared' : '')
    : trip.flightNumber && !trip.pnrNumber ? trip.flightNumber
    : (trip.pnrNumber || trip.flightNumber) ? 'Ticket details shared' : '';
  if (!label) return null;
  const cls = size === 'sm' ? 'px-1.5 py-0.5 rounded-md text-[11px]' : 'px-2 py-1 rounded-lg text-[12px]';
  return <span className={`font-semibold text-sky-700 bg-sky-50 shrink-0 ${cls}`}>{label}</span>;
}

// Which train the traveller is on, e.g. "12301 · Howrah-New Delhi Rajdhani Express"
function TrainLine({ trip, className = '' }) {
  if (trip.transportMode !== 'train' || !trip.trainNumber) return null;
  return (
    <div className={`flex items-center gap-1.5 min-w-0 text-[12.5px] text-slate-700 ${className}`}>
      <Train size={13} className="shrink-0 text-kb-600" />
      <span className="truncate"><span className="font-semibold font-mono">{trip.trainNumber}</span>{trip.trainName ? ` · ${trip.trainName}` : ''}</span>
    </div>
  );
}

const fmtTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};



function Avatar({ user, verified }) {
  return (
    <div className="relative shrink-0">
      <div className="w-9 h-9 rounded-full overflow-hidden bg-orange-50 border-2 border-white shadow-sm flex items-center justify-center font-bold text-xs text-orange-600"
        style={verified ? { borderColor: '#3b82f6' } : {}}>
        {user?.profileImage
          ? <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
          : user?.name?.[0]?.toUpperCase()}
      </div>
      {/* Instagram-style blue verified tick */}
      {verified && (
        <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center border-2 border-white">
          <svg viewBox="0 0 10 8" width="7" height="6" fill="white">
            <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
        </div>
      )}
    </div>
  );
}

// variant="row" → desktop-web list row (used only by desktop pages); default is the mobile card
export default function TripCard({ trip, showDelete, onDelete, onEdit, onMarkFull, isPast = false, variant = 'card' }) {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const authGate   = useAuthGate();
  const [showProfile, setShowProfile] = useState(false);
  const [showDetail,  setShowDetail]  = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const openRequest = () => authGate(() => setShowRequest(true));

  const Icon       = TRANSPORT_ICONS[trip.transportMode] || Train;
  const traveler   = trip.userId;
  const isOwn      = traveler?._id === user?._id || trip.userId === user?._id;

  // Departure → arrival string
  const dep = fmtTime(trip.departureTime);
  const arr = fmtTime(trip.arrivalTime);
  let duration = '';
  if (trip.departureTime && trip.arrivalTime) {
    const [dh, dm] = trip.departureTime.split(':').map(Number);
    const [ah, am] = trip.arrivalTime.split(':').map(Number);
    const mins = (ah * 60 + am) - (dh * 60 + dm);
    if (mins > 0) {
      const h = Math.floor(mins / 60), m = mins % 60;
      duration = `${h > 0 ? h + 'h ' : ''}${m > 0 ? m + 'm' : ''}`.trim();
    }
  }

  const [showShare, setShowShare] = useState(false);
  const handleShare = (e) => { e?.stopPropagation?.(); setShowShare(true); };

  const modals = (
    <>
      {showShare && <Suspense fallback={null}><ShareCardSheet trip={trip} onClose={() => setShowShare(false)} /></Suspense>}
      {showProfile && traveler && !isPast && (
        <TravelerProfileModal
          travelerId={traveler._id}
          travelerSnap={traveler}
          onClose={() => setShowProfile(false)}
          onChat={() => { setShowProfile(false); authGate(() => navigate(`/chat/${traveler._id}`)); }}
        />
      )}
      {showDetail && !isPast && (
        <TripDetailModal trip={trip} onClose={() => setShowDetail(false)} />
      )}
      {showRequest && !isPast && !isOwn && <BookingRequestSheet trip={trip} onClose={() => setShowRequest(false)} />}
    </>
  );

  if (variant === 'row') {
    const hasTraveler = traveler && typeof traveler === 'object';
    const clickable = !isOwn && !isPast;
    const actBtn = 'h-9 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors';
    return (
      <>
        <div
          className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_7.5rem_auto] items-center gap-6 px-5 py-4 transition-colors ${clickable ? 'cursor-pointer hover:bg-slate-50' : ''} ${isPast ? 'opacity-60' : ''}`}
          onClick={() => { if (clickable) setShowDetail(true); }}>

          {/* Who */}
          <div className="flex items-center gap-3 min-w-0">
            {isOwn ? (
              <>
                <span className="w-10 h-10 rounded-xl bg-kb-50 text-kb-600 flex items-center justify-center shrink-0"><Icon size={18} /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">Your trip</span>
                  <span className="block text-xs text-slate-500 mt-0.5">{TRANSPORT_LABELS[trip.transportMode]}{isPast ? ' · Past' : ''}</span>
                </span>
              </>
            ) : hasTraveler ? (
              <>
                <span className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 text-sm font-semibold text-slate-600">
                  {traveler.profileImage ? <img src={traveler.profileImage} alt="" className="w-full h-full object-cover" loading="lazy" /> : traveler.name?.[0]?.toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold text-slate-900 truncate">{traveler.name}</span>
                    <VerifiedOrBadges user={traveler} size={18} />
                    <WorkBadge work={traveler.work} />
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                    {traveler.totalRatings > 0 ? (
                      <><Star size={12} className="fill-amber-400 text-amber-400" />
                        <span className="font-semibold text-slate-800">{traveler.rating?.toFixed(1)}</span>
                        <span className="text-slate-400">({traveler.totalRatings})</span></>
                    ) : <span className="text-slate-400">No reviews yet</span>}
                    {traveler.tripsCompleted > 0 && <span className="text-slate-400">· {traveler.tripsCompleted} deliveries</span>}
                  </span>
                </span>
              </>
            ) : <span className="text-sm text-slate-500">Traveller</span>}
          </div>

          {/* Route + schedule */}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
              <span className="truncate">{trip.fromCity}</span>
              <span className="text-slate-400 shrink-0">→</span>
              <span className="truncate">{trip.toCity}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 min-w-0">
              <Icon size={13} className="shrink-0" />
              <span className="truncate">
                {TRANSPORT_LABELS[trip.transportMode]} · {formatTripDatesLong(trip)}
                {dep ? ` · Departs ${dep}` : ''}{arr ? ` · Arrives ${arr}` : ''}{duration ? ` (${duration})` : ''}
              </span>
            </div>
            <TrainLine trip={trip} className="mt-1" />
            {(trip.pickupStation || trip.pnrNumber || trip.trainNumber || trip.flightNumber) && (
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 min-w-0">
                {trip.pickupStation && <span className="truncate flex items-center gap-1"><MapPin size={11} className="shrink-0" />{trip.pickupStation}</span>}
                <TicketBadge trip={trip} size="sm" />
              </div>
            )}
          </div>

          {/* Capacity */}
          <div className="text-right">
            <div className="text-sm font-semibold text-slate-900">₹{trip.pricePerKg}<span className="text-slate-400 font-normal">/kg</span></div>
            <div className="text-xs text-slate-500 mt-0.5">{trip.availableWeight} kg space</div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-1.5" onClick={e => e.stopPropagation()}>
            {!isPast && (
              <button type="button" onClick={handleShare} title="Share" aria-label="Share"
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 flex items-center justify-center transition-colors">
                <Share2 size={16} />
              </button>
            )}
            {!isOwn && !isPast && hasTraveler && (
              <>
                <button type="button" onClick={() => authGate(() => navigate(`/chat/${traveler._id}`))}
                  className={`${actBtn} border border-slate-200 text-slate-700 hover:bg-slate-50`}>
                  <MessageCircle size={14} /> Chat
                </button>
                <button type="button" onClick={openRequest}
                  className={`${actBtn} bg-kb-500 hover:bg-kb-600 text-white`}>
                  <Send size={14} /> Request
                </button>
              </>
            )}
            {isOwn && !isPast && (
              <>
                {onMarkFull && (
                  <button type="button" onClick={onMarkFull} className={`${actBtn} border border-slate-200 text-slate-700 hover:bg-slate-50`}>
                    <CheckCircle size={14} /> Mark full
                  </button>
                )}
                {onEdit && (
                  <button type="button" onClick={onEdit} className={`${actBtn} border border-slate-200 text-slate-700 hover:bg-slate-50`}>
                    <Edit2 size={13} /> Edit
                  </button>
                )}
                {showDelete && (
                  <button type="button" onClick={onDelete} aria-label="Delete trip" title="Delete trip"
                    className="w-9 h-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors">
                    <Trash2 size={15} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {modals}
      </>
    );
  }

  const hasTraveler = traveler && typeof traveler === 'object';
  const clickable = !isOwn && !isPast;
  const sBtn = 'h-9 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors';
  const meta = [TRANSPORT_LABELS[trip.transportMode], formatTripDatesLong(trip), dep && `${dep}${arr ? `–${arr}` : ''}`].filter(Boolean).join(' · ');
  return (
    <>
      <div className={`bg-white border border-slate-200 rounded-2xl px-3.5 py-3 ${isPast ? 'opacity-60' : ''} ${clickable ? 'active:bg-slate-50' : ''}`}
        onClick={() => { if (clickable) setShowDetail(true); }}>

        {/* Route and price */}
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 mt-0.5"><Icon size={17} /></span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-slate-900 min-w-0">
              <span className="truncate">{trip.fromCity}</span><span className="text-slate-400 shrink-0">→</span><span className="truncate">{trip.toCity}</span>
            </div>
            <p className="text-[12.5px] text-slate-500 truncate">{meta}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[15px] font-bold text-slate-900 leading-tight">₹{trip.pricePerKg}<span className="text-[11px] font-medium text-slate-400">/kg</span></p>
            <p className="text-[11.5px] text-slate-500">Space for {trip.availableWeight} kg</p>
          </div>
        </div>
        <TrainLine trip={trip} className="mt-1.5 pl-12" />
        {(trip.pickupStation || trip.pnrNumber || trip.trainNumber || trip.flightNumber) && (
          <div className="flex items-center gap-2 mt-1.5 pl-12 min-w-0">
            {trip.pickupStation && <span className="flex items-center gap-1 text-[12px] text-slate-500 min-w-0"><MapPin size={12} className="shrink-0" /><span className="truncate">{trip.pickupStation}</span></span>}
            <TicketBadge trip={trip} size="sm" />
          </div>
        )}

        {/* Who and actions */}
        {isOwn ? (
          !isPast && (
            <div className="flex items-center gap-2 mt-2.5 pt-2.5 border-t border-slate-100" onClick={e => e.stopPropagation()}>
              <span className="flex-1 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Your trip</span>
              <button type="button" onClick={handleShare} aria-label="Share" className="w-9 h-9 rounded-lg text-slate-400 active:bg-emerald-50 active:text-emerald-600 flex items-center justify-center"><Share2 size={16} /></button>
              {onEdit && <button type="button" onClick={onEdit} className={`${sBtn} border border-slate-200 text-slate-800 active:bg-slate-50`}><Edit2 size={14} /> Edit</button>}
              {onMarkFull && <button type="button" onClick={onMarkFull} className={`${sBtn} border border-slate-200 text-slate-800 active:bg-slate-50`}><CheckCircle size={14} /> Full</button>}
              {showDelete && <button type="button" onClick={onDelete} aria-label="Delete trip" className="w-9 h-9 rounded-lg border border-red-200 text-red-600 active:bg-red-50 flex items-center justify-center"><Trash2 size={15} /></button>}
            </div>
          )
        ) : hasTraveler && (
          <div className="flex items-center gap-2.5 mt-2.5 pt-2.5 border-t border-slate-100" onClick={e => e.stopPropagation()}>
            <button type="button" onClick={() => !isPast && setShowProfile(true)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
              <span className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 text-[12px] font-semibold text-slate-600">
                {traveler.profileImage ? <img src={traveler.profileImage} alt="" className="w-full h-full object-cover" loading="lazy" /> : traveler.name?.[0]?.toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 min-w-0">
                  <span className="text-[13px] font-semibold text-slate-900 truncate">{traveler.name}</span>
                  <VerifiedOrBadges user={traveler} size={16} />
                </span>
                <span className="flex items-center gap-1 text-[11.5px] text-slate-500 truncate">
                  {traveler.totalRatings > 0
                    ? <><Star size={11} className="fill-amber-400 text-amber-400" />{traveler.rating?.toFixed(1)} ({traveler.totalRatings})</>
                    : 'New traveller'}
                  {traveler.work?.org ? <WorkBadge work={traveler.work} className="ml-1" /> : traveler.tripsCompleted > 0 && <> · {traveler.tripsCompleted} trips</>}
                </span>
              </span>
            </button>
            {!isPast && (
              <>
                <button type="button" onClick={() => authGate(() => navigate(`/chat/${traveler._id}`))} aria-label="Chat"
                  className="w-9 h-9 rounded-lg border border-slate-200 text-slate-700 active:bg-slate-50 flex items-center justify-center shrink-0"><MessageCircle size={16} /></button>
                <button type="button" onClick={openRequest} className={`${sBtn} bg-kb-500 active:bg-kb-600 text-white shrink-0`}><Send size={14} /> Request</button>
              </>
            )}
          </div>
        )}
      </div>

      {modals}
    </>
  );
}
