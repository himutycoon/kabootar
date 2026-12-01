import WorkBadge from './WorkBadge';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../hooks/useAuthGate';
import { useEffect, useState, lazy, Suspense } from 'react';
import { pushBackHandler } from '../lib/backStack';
import { VerifiedOrBadges } from './Badges';
import { formatDistanceToNow, format } from 'date-fns';
import { MapPin, Trash2, MessageCircle, Star, Zap, CheckCircle, IndianRupee, Edit2, FileText, Smartphone, Shirt, Package, CalendarDays, Image as ImageIcon, X, Share2 } from 'lucide-react';

const ShareCardSheet = lazy(() => import('./ShareCardSheet'));
const ITEM_EMOJI = { documents: '📄', electronics: '📱', clothes: '👕', others: '📦' };
const ITEM_LABEL = { documents: 'Documents', electronics: 'Electronics', clothes: 'Clothes', others: 'Other item' };

// Human-readable status — no jargon
const STATUS_LABEL = {
  open:       'Looking for carrier',
  matched:    'Carrier found',
  requested:  'Awaiting response',
  accepted:   'Carrier accepted',
  picked:     'Picked up ✓',
  in_transit: 'In transit 🚀',
  delivered:  'Delivered ✓',
  cancelled:  'Cancelled',
};
const STATUS_COLOR = {
  open:       'bg-emerald-50 text-emerald-700',
  matched:    'bg-blue-50 text-blue-700',
  requested:  'bg-blue-50 text-blue-700',
  accepted:   'bg-amber-50 text-amber-700',
  picked:     'bg-orange-50 text-orange-700',
  in_transit: 'bg-amber-50 text-amber-700',
  delivered:  'bg-stone-100 text-stone-600',
  cancelled:  'bg-stone-100 text-stone-500',
};



function SenderAvatar({ user }) {
  return (
    <div className="w-8 h-8 rounded-full overflow-hidden bg-blue-50 border border-blue-100 flex items-center justify-center font-bold text-xs text-blue-600 shrink-0">
      {user?.profileImage
        ? <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
        : user?.name?.[0]?.toUpperCase()}
    </div>
  );
}

// Desktop row variant — plain labels and icons instead of emoji
const DESK_STATUS = {
  open:       ['Looking for a traveller', 'bg-emerald-50 text-emerald-700'],
  matched:    ['Traveller found',         'bg-sky-50 text-sky-700'],
  requested:  ['Awaiting response',       'bg-sky-50 text-sky-700'],
  accepted:   ['Accepted',                'bg-amber-50 text-amber-700'],
  picked:     ['Picked up',               'bg-amber-50 text-amber-700'],
  in_transit: ['In transit',              'bg-amber-50 text-amber-700'],
  delivered:  ['Delivered',               'bg-slate-100 text-slate-600'],
  completed:  ['Completed',               'bg-slate-100 text-slate-600'],
  cancelled:  ['Cancelled',               'bg-slate-100 text-slate-500'],
};
const DESK_ITEM_ICON = { documents: FileText, electronics: Smartphone, clothes: Shirt, others: Package };

// variant="row" → desktop-web list row (used only by desktop pages); default is the mobile card
export default function ParcelCard({ parcel, showDelete, onDelete, onFindMatch, onEdit, variant = 'card' }) {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const authGate   = useAuthGate();
  const sender     = parcel.userId;
  const isOwn      = sender?._id === user?._id || parcel.userId === user?._id;

  const [showShare, setShowShare] = useState(false);
  const handleShare = (e) => { e?.stopPropagation?.(); setShowShare(true); };

  const timeAgo     = formatDistanceToNow(new Date(parcel.createdAt), { addSuffix: true });

  if (variant === 'row') {
    const ItemIcon = DESK_ITEM_ICON[parcel.itemType] || Package;
    const [stLabel, stCls] = DESK_STATUS[parcel.status] || [parcel.status, 'bg-slate-100 text-slate-600'];
    const hasSender = sender && typeof sender === 'object';
    const actBtn = 'h-9 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors';
    return (
      <>
      <div className="grid grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-5 px-5 py-4">
        <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"><ItemIcon size={18} /></span>

        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-slate-900 truncate">{parcel.fromCity} <span className="text-slate-400 font-normal">→</span> {parcel.toCity}</span>
            <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${stCls}`}>{stLabel}</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">
            {ITEM_LABEL[parcel.itemType] || 'Item'} · approx {parcel.weight} kg
            {parcel.pickupStation ? ` · ${parcel.pickupStation}` : ''}
            {parcel.neededBy ? ` · Needed by ${format(new Date(parcel.neededBy), 'd MMM')}` : ''}
          </div>
          {parcel.description && <div className="text-xs text-slate-400 mt-0.5 truncate">{parcel.description}</div>}
          {parcel.photos?.length > 0 && <div className="mt-2"><PhotoStrip photos={parcel.photos} size={40} /></div>}
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          {hasSender && !isOwn ? (
            <>
              <span className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
                {sender.profileImage ? <img src={sender.profileImage} alt="" className="w-full h-full object-cover" loading="lazy" /> : sender.name?.[0]?.toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[13px] font-semibold text-slate-800 truncate">{sender.name}</span>
                  <VerifiedOrBadges user={sender} size={18} />
                  <WorkBadge work={sender.work} />
                </span>
                <span className="block text-xs text-slate-400 truncate">
                  {sender.totalRatings > 0 ? `★ ${sender.rating?.toFixed(1)} (${sender.totalRatings})` : 'No reviews yet'}{sender.city ? ` · ${sender.city}` : ''}
                </span>
              </span>
            </>
          ) : <span className="text-[13px] text-slate-500">Your request</span>}
        </div>

        <div className="flex items-center justify-end gap-4">
          <div className="text-right">
            {parcel.offeredPrice
              ? <div className="text-sm font-semibold text-slate-900">₹{parcel.offeredPrice}<span className="text-slate-400 font-normal text-xs"> offered</span></div>
              : <div className="text-xs text-slate-500">Price open</div>}
            <div className="text-xs text-slate-400 mt-0.5 whitespace-nowrap">{timeAgo}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={handleShare} title="Share" aria-label="Share"
              className="w-9 h-9 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 flex items-center justify-center transition-colors">
              <Share2 size={16} />
            </button>
            {onEdit && isOwn && parcel.status === 'open' && (
              <button type="button" onClick={onEdit} className={`${actBtn} border border-slate-200 text-slate-700 hover:bg-slate-50`}>
                <Edit2 size={13} /> Edit
              </button>
            )}
            {showDelete && (
              <button type="button" onClick={onDelete} aria-label="Delete request" title="Delete request"
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors">
                <Trash2 size={15} />
              </button>
            )}
            {isOwn && onFindMatch && parcel.status === 'open' && (
              <button type="button" onClick={() => authGate(() => onFindMatch())} className={`${actBtn} bg-kb-500 hover:bg-kb-600 text-white`}>
                <Zap size={14} /> Find travellers
              </button>
            )}
            {!isOwn && hasSender && (
              <button type="button" onClick={() => authGate(() => navigate(`/chat/${sender._id}`))} className={`${actBtn} bg-kb-500 hover:bg-kb-600 text-white`}>
                <MessageCircle size={14} /> Chat
              </button>
            )}
          </div>
        </div>
      </div>
      {showShare && <Suspense fallback={null}><ShareCardSheet parcel={parcel} onClose={() => setShowShare(false)} /></Suspense>}
      </>
    );
  }

  {
    const ItemIcon = DESK_ITEM_ICON[parcel.itemType] || Package;
    const [stLabel, stCls] = DESK_STATUS[parcel.status] || [parcel.status, 'bg-slate-100 text-slate-600'];
    const hasSender = sender && typeof sender === 'object';
    const sBtn = 'h-9 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors';
    return (
      <>
      <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-3">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 mt-0.5"><ItemIcon size={17} /></span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-slate-900 min-w-0">
              <span className="truncate">{parcel.fromCity}</span><span className="text-slate-400 shrink-0">→</span><span className="truncate">{parcel.toCity}</span>
            </div>
            <p className="text-[12.5px] text-slate-500 truncate">{ITEM_LABEL[parcel.itemType] || 'Item'} · {parcel.weight} kg · {timeAgo}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[15px] font-bold text-slate-900 leading-tight">{parcel.offeredPrice ? `₹${parcel.offeredPrice}` : 'Open'}</p>
            <p className="text-[11.5px] text-slate-500">{parcel.neededBy ? `by ${format(new Date(parcel.neededBy), 'd MMM')}` : 'price'}</p>
          </div>
        </div>

        {parcel.description && <p className="text-[13px] text-slate-600 mt-2 line-clamp-1">{parcel.description}</p>}
        {parcel.photos?.length > 0 && <div className="mt-2"><PhotoStrip photos={parcel.photos} size={48} /></div>}
        {(parcel.pickupStation || isOwn) && (
          <div className="flex items-center gap-2 mt-1.5 min-w-0">
            {isOwn && <span className={`text-[11.5px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${stCls}`}>{stLabel}</span>}
            {parcel.pickupStation && <span className="flex items-center gap-1 text-[12px] text-slate-500 min-w-0"><MapPin size={12} className="shrink-0" /><span className="truncate">{parcel.pickupStation}</span></span>}
          </div>
        )}

        {hasSender && !isOwn && (
          <div className="flex items-center gap-2.5 mt-2.5 pt-2.5 border-t border-slate-100">
            <span className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center text-[12px] font-semibold text-slate-600 shrink-0">
              {sender.profileImage ? <img src={sender.profileImage} alt="" className="w-full h-full object-cover" loading="lazy" /> : sender.name?.[0]?.toUpperCase()}
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1 min-w-0">
                <span className="text-[13px] font-semibold text-slate-900 truncate">{sender.name}</span>
                <VerifiedOrBadges user={sender} size={16} />
              </span>
              <span className="block text-[11.5px] text-slate-500 truncate">
                {sender.totalRatings > 0 ? `★ ${sender.rating?.toFixed(1)} (${sender.totalRatings})` : 'New sender'}{sender.work?.org ? '' : sender.city ? ` · ${sender.city}` : ''}{sender.work?.org && <WorkBadge work={sender.work} className="ml-1 align-middle" />}
              </span>
            </span>
            <button type="button" onClick={handleShare} aria-label="Share"
              className="w-9 h-9 rounded-lg text-slate-400 active:bg-emerald-50 active:text-emerald-600 flex items-center justify-center shrink-0"><Share2 size={16} /></button>
            <button type="button" onClick={() => authGate(() => navigate(`/chat/${sender._id}`))}
              className={`${sBtn} bg-kb-500 active:bg-kb-600 text-white shrink-0`}><MessageCircle size={14} /> Chat</button>
          </div>
        )}

        {isOwn && (onEdit || showDelete || onFindMatch || parcel.status === 'open') && (
          <div className="flex gap-2 mt-2.5 pt-2.5 border-t border-slate-100">
            {onFindMatch && parcel.status === 'open' && (
              <button type="button" onClick={() => authGate(() => onFindMatch())} className={`${sBtn} flex-[2] bg-kb-500 active:bg-kb-600 text-white`}><Zap size={14} /> Find travellers</button>
            )}
            {onEdit && parcel.status === 'open' && (
              <button type="button" onClick={onEdit} className={`${sBtn} flex-1 border border-slate-200 text-slate-800 active:bg-slate-50`}><Edit2 size={14} /> Edit</button>
            )}
            {parcel.status === 'open' && (
              <button type="button" onClick={handleShare} aria-label="Share" className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 active:bg-slate-50 flex items-center justify-center shrink-0"><Share2 size={15} /></button>
            )}
            {showDelete && (
              <button type="button" onClick={onDelete} aria-label="Delete request"
                className="w-9 h-9 rounded-lg border border-red-200 text-red-600 active:bg-red-50 flex items-center justify-center shrink-0"><Trash2 size={15} /></button>
            )}
          </div>
        )}
      </div>
      {showShare && <Suspense fallback={null}><ShareCardSheet parcel={parcel} onClose={() => setShowShare(false)} /></Suspense>}
      </>
    );
  }
}

// Parcel photo thumbnails; tap one to see it full screen
export function PhotoStrip({ photos, size = 64 }) {
  const [open, setOpen] = useState(null);
  const isOpen = open !== null;
  useEffect(() => (isOpen ? pushBackHandler(() => setOpen(null)) : undefined), [isOpen]);
  return (
    <>
      <div className="flex gap-2" onClick={e => e.stopPropagation()}>
        {photos.map((url, i) => (
          <button key={url} type="button" onClick={() => setOpen(i)} aria-label={`View photo ${i + 1}`}
            className="rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0" style={{ width: size, height: size }}>
            <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="fixed inset-0 z-[80] bg-slate-950/90 flex flex-col animate-fade-in" onClick={() => setOpen(null)} role="dialog" aria-label="Parcel photo">
          <div className="flex items-center justify-between px-4 text-white/80 text-[13px]" style={{ paddingTop: 'calc(env(safe-area-inset-top,0px) + 12px)' }}>
            <span className="inline-flex items-center gap-1.5"><ImageIcon size={15} /> {open + 1} of {photos.length}</span>
            <button type="button" aria-label="Close" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-white"><X size={22} /></button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 min-h-0">
            <img src={photos[open]} alt="" className="max-w-full max-h-full object-contain rounded-lg" onClick={e => { e.stopPropagation(); setOpen((open + 1) % photos.length); }} />
          </div>
        </div>
      )}
    </>
  );
}
