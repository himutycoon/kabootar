import { useState, useEffect, useRef } from 'react';
import { saveCache, readCache } from '../lib/offlineCache';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { getSocket, getRoomId } from '../lib/socket';
import { ArrowLeft, Send, Star, IndianRupee, Check, X, ImageIcon, MoreVertical, BadgeCheck, ShieldCheck } from 'lucide-react';
import ReportBlockSheet from '../components/ReportBlockSheet';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import RatingModal from '../components/RatingModal';
import KabutarLoader from '../components/KabutarLoader';
import toast from 'react-hot-toast';
import { useDesktopWeb } from '../hooks/useDesktopWeb';
import MessagesLayout from '../components/desktop/MessagesLayout';
import DealPanel from '../components/DealPanel';
import { shrinkImage } from '../lib/image';

function activeLabel(isOnline, lastSeenAt) {
  if (isOnline) return null;
  if (!lastSeenAt) return 'Offline';
  const m = Math.floor((Date.now() - lastSeenAt) / 60000);
  if (m < 1)  return 'Active just now';
  if (m < 60) return `Active ${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Active ${h}h ago`;
  return `Active ${Math.floor(h / 24)}d ago`;
}

export default function ChatPage() {
  const { userId } = useParams();
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();
  const d          = useDesktopWeb(); // desktop browser → render inside the two-pane messages shell

  const [cachedChat] = useState(() => readCache(`chat_${userId}`));
  const [messages,       setMessages]       = useState(() => cachedChat?.data?.messages || []);
  const [partner,        setPartner]        = useState(() => cachedChat?.data?.partner || location.state?.partner || null);
  const [text,           setText]           = useState('');
  const [loading,        setLoading]        = useState(!cachedChat);
  const [showRating,     setShowRating]     = useState(false);
  const [showSafetyMenu, setShowSafetyMenu] = useState(false);
  const [cachedDeal] = useState(() => readCache(`chatdeal_${userId}`));
  const [activeParcel,   setActiveParcel]   = useState(() => cachedDeal?.data?.active || null);
  const [reviewableParcel, setReviewableParcel] = useState(null);
  const [showOfferPanel, setShowOfferPanel] = useState(false);
  const [offerAmount,    setOfferAmount]    = useState('');
  const [sendingOffer,   setSendingOffer]   = useState(false);
  const [sendingImage,   setSendingImage]   = useState(false);
  const [isOnline,       setIsOnline]       = useState(false);
  const [lastSeenAt,     setLastSeenAt]     = useState(null);
  const [partnerTyping,  setPartnerTyping]  = useState(false);
  const [offerParcels,  setOfferParcels]  = useState([]);   // parcels this offer can be about
  const [offerParcelId, setOfferParcelId] = useState('');
  const [parcelsTick,   setParcelsTick]   = useState(0);
  const refreshDeal = () => setParcelsTick(t => t + 1);

  const bottomRef     = useRef(null);
  const typingTimer   = useRef(null);
  const isTypingRef   = useRef(false);
  const imageInputRef = useRef(null);
  const inputRef      = useRef(null);
  const roomId = user?._id && userId ? getRoomId(user._id, userId) : null;

  useEffect(() => {
    api.get(`/chat/${userId}`)
      .then(r => { setMessages(r.data.messages); setPartner(r.data.partner); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId, user?._id]);

  // The parcel(s) between these two people: the active deal, anything reviewable,
  // and open requests an offer can be about. Refreshed when a deal or code step changes.
  useEffect(() => {
    if (!user?._id) return;
    Promise.all([
      api.get('/parcels/my'),
      api.get(`/parcels/by-sender/${userId}`).catch(() => ({ data: { parcels: [] } })),
    ]).then(([mine, theirs]) => {
      const parcels = mine.data.parcels || [];
      const idOf = (x) => String(x?._id || x || '');
      const between = (p) => (idOf(p.userId) === userId && idOf(p.travelerId) === user._id) || (idOf(p.travelerId) === userId && idOf(p.userId) === user._id);

      const active = parcels.find(p => between(p) && !['completed', 'cancelled'].includes(p.status)) || null;
      setActiveParcel(active);
      saveCache(`chatdeal_${userId}`, { active });
      // A completed delivery between us that I haven't reviewed yet
      setReviewableParcel(parcels.find(p => {
        if (!between(p) || p.status !== 'completed') return false;
        return idOf(p.userId) === user._id ? !p.senderReviewed : !p.travelerReviewed;
      }) || null);

      const candidates = [
        ...(active && active.status === 'accepted' ? [active] : []),
        ...parcels.filter(p => p.status === 'open' && idOf(p.userId) === user._id),
        ...(theirs.data.parcels || []).filter(p => p.status === 'open'),
      ];
      const seen = new Set();
      const unique = candidates.filter(p => (seen.has(String(p._id)) ? false : seen.add(String(p._id))));
      setOfferParcels(unique);
      setOfferParcelId(prev => (unique.some(p => String(p._id) === prev) ? prev : (unique[0] ? String(unique[0]._id) : '')));
    }).catch(() => {});
  }, [userId, user?._id, parcelsTick]);

  useEffect(() => {
    if (!roomId) return;
    const socket = getSocket();
    socket.emit('join_room', roomId);
    socket.emit('check_online', userId);

    const onMsg = (msg) => setMessages(prev => {
      // Messages from other conversations also arrive (for chat-list badges) — ignore them here
      if (![String(msg.senderId), String(msg.receiverId)].includes(String(userId))) return prev;
      if (prev.find(m => m._id === msg._id)) return prev;
      const base = msg.type === 'image' ? prev.filter(m => !m.sending) : prev;
      return [...base, msg];
    });
    const onTyping    = () => setPartnerTyping(true);
    const onStop      = () => setPartnerTyping(false);
    const onStatus    = ({ isOnline: o, lastSeenAt: ls }) => { setIsOnline(o); setLastSeenAt(ls); };
    const onOnline    = ({ userId: uid }) => { if (uid === userId) setIsOnline(true); };
    const onOffline   = ({ userId: uid, lastSeenAt: ls }) => { if (uid === userId) { setIsOnline(false); setLastSeenAt(ls); } };

    const onMsgError  = ({ message } = {}) => toast.error(message || 'Message not sent');
    // The other person answered an offer, or a handover step finished
    const onOfferUpdated = ({ messageId, offerStatus } = {}) => {
      setMessages(prev => prev.map(m => (String(m._id) === String(messageId) ? { ...m, offerStatus } : m)));
      refreshDeal();
    };
    const onParcelChanged = () => refreshDeal();
    socket.on('offer_updated',          onOfferUpdated);
    socket.on('parcel_completed',       onParcelChanged);
    socket.on('delivery_confirmed',     onParcelChanged);
    socket.on('parcel_in_progress',     onParcelChanged);
    socket.on('parcel_updated',         onParcelChanged);
    socket.on('message_error',          onMsgError);
    socket.on('receive_message',        onMsg);
    socket.on('partner_typing',         onTyping);
    socket.on('partner_stopped_typing', onStop);
    socket.on('online_status',          onStatus);
    socket.on('user_online',            onOnline);
    socket.on('user_offline',           onOffline);

    return () => {
      socket.off('message_error',          onMsgError);
      socket.off('offer_updated',          onOfferUpdated);
      socket.off('parcel_completed',       onParcelChanged);
      socket.off('delivery_confirmed',     onParcelChanged);
      socket.off('parcel_in_progress',     onParcelChanged);
      socket.off('parcel_updated',         onParcelChanged);
      socket.off('receive_message',        onMsg);
      socket.off('partner_typing',         onTyping);
      socket.off('partner_stopped_typing', onStop);
      socket.off('online_status',          onStatus);
      socket.off('user_online',            onOnline);
      socket.off('user_offline',           onOffline);
    };
  }, [roomId, userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, partnerTyping]);

  // Keep the latest messages on the device so reopening a chat is instant
  useEffect(() => {
    if (!partner || loading) return; // only save once the real messages have arrived
    const sent = messages.filter(x => !x.sending).slice(-60);
    if (sent.length) saveCache(`chat_${userId}`, { messages: sent, partner });
  }, [messages, partner, loading, userId]);

  const emitTyping = () => {
    if (!roomId) return;
    const s = getSocket();
    if (!isTypingRef.current) { isTypingRef.current = true; s.emit('typing', { roomId }); }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => { isTypingRef.current = false; s.emit('stop_typing', { roomId }); }, 2000);
  };

  const sendMessage = async (payload = text.trim(), msgType = 'text', amount = null, imageUrl = null, parcelId = null) => {
    if (msgType === 'text' && !payload) return;
    if (msgType === 'text') { setText(''); isTypingRef.current = false; inputRef.current?.focus(); }
    const s = getSocket();
    if (s.connected) {
      s.emit('send_message', { senderId: user._id, receiverId: userId, text: payload, type: msgType, amount, imageUrl, parcelId, roomId });
    } else {
      const res = await api.post(`/chat/${userId}`, { text: payload, type: msgType, amount, imageUrl, parcelId });
      setMessages(prev => [...prev, res.data.message]);
    }
  };

  const sendOffer = async () => {
    const amt = parseFloat(offerAmount);
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return; }
    if (!offerParcelId) { toast.error('Choose which parcel this offer is for'); return; }
    setSendingOffer(true);
    await sendMessage(`Offer: ₹${amt}`, 'offer', amt, null, offerParcelId);
    setShowOfferPanel(false); setOfferAmount(''); setSendingOffer(false);
  };

  // The server assigns the traveller and locks the price; both people see the result
  const respondToOffer = async (msg, action) => {
    try {
      const { data } = await api.post(`/chat/offers/${msg._id}/respond`, { action });
      setMessages(prev => prev.map(m => (String(m._id) === String(msg._id) ? { ...m, offerStatus: data.message.offerStatus } : m)));
      refreshDeal();
      toast.success(action === 'accept' ? 'Deal agreed. You can arrange the handover here.' : 'Offer declined');
    } catch (err) { toast.error(err.response?.data?.message || 'Could not update. Try again'); }
  };

  // Photos go to our server (shrunk first); the chat then gets a link to the stored photo
  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose a photo'); return; }
    setSendingImage(true);
    const tempId  = `temp_img_${Date.now()}`;
    const preview = URL.createObjectURL(file);
    setMessages(prev => [...prev, {
      _id: tempId, senderId: user._id, type: 'image', imageUrl: preview, text: '',
      timestamp: new Date().toISOString(), sending: true,
    }]);
    try {
      const small = await shrinkImage(file);
      const fd = new FormData();
      fd.append('image', small);
      const { data } = await api.post(`/chat/${userId}/image`, fd);
      // The live connection may already have delivered it; don't show it twice
      setMessages(prev => {
        const rest = prev.filter(m => m._id !== tempId);
        return rest.some(m => String(m._id) === String(data.message._id)) ? rest : [...rest, data.message];
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't send the photo. Try again");
      setMessages(prev => prev.filter(m => m._id !== tempId));
    } finally {
      URL.revokeObjectURL(preview);
      setSendingImage(false);
    }
  };

  // Capitalise the first letter and the first letter after . ! ? or a new line, only for what was just typed
  const autoCapitalise = (next, prev) => {
    if (next.length <= prev.length) return next; // deleting: leave as is
    const i = next.length - 1;
    const ch = next[i];
    if (ch === ch.toUpperCase() || ch === ch.toLowerCase()) return next; // not a letter
    const before = next.slice(0, i);
    const startsSentence = before.trim() === '' || /[.!?]\s+$/.test(before) || /\n\s*$/.test(before);
    return startsSentence ? before + ch.toUpperCase() : next;
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const isMine = (msg) => msg.senderId === user?._id || msg.senderId?._id === user?._id;

  if (loading && !partner && d) return (
    <MessagesLayout activeId={userId}>
      <div className="flex-1 flex items-center justify-center"><KabutarLoader text="Opening chat…" /></div>
    </MessagesLayout>
  );
  if (loading && !partner) return (
    <div className="fixed inset-0 bg-white flex flex-col z-50">
      <div className="h-14 border-b border-stone-100 animate-pulse bg-white" />
      <div className="flex-1 flex items-center justify-center bg-stone-50"><KabutarLoader text="Opening chat…" /></div>
    </div>
  );

  const activeStatus = activeLabel(isOnline, lastSeenAt);

  const pane = (
    // ── Mobile: fixed full-screen layout · Desktop: fills the right pane of the messages shell ──
    <div className={d ? 'flex-1 min-h-0 flex flex-col bg-[#FAF9F7]' : 'fixed inset-0 z-50 flex flex-col bg-[#FAF9F7] font-inter'}
         style={d ? undefined : { paddingTop: 'env(safe-area-inset-top,0px)', paddingBottom: 'env(safe-area-inset-bottom,0px)' }}>

      {/* ── Header — always visible at top ── */}
      <div className={`bg-white border-b px-4 py-3 flex items-center gap-3 shrink-0 ${d ? 'border-slate-200 px-5' : 'border-slate-200'}`}
           style={d ? undefined : { boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        {!d && (
          <button onClick={() => navigate(-1)} aria-label="Back" className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-slate-700 active:bg-slate-100">
            <ArrowLeft size={21} />
          </button>
        )}

        {/* Avatar + online dot */}
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center font-semibold text-slate-600 text-sm">
            {partner?.profileImage
              ? <img src={partner.profileImage} alt={partner.name} className="w-full h-full object-cover" />
              : partner?.name?.[0]?.toUpperCase()}
          </div>
          {isOnline && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-slate-900 text-[15px] truncate">{partner?.name}</span>
            {partner?.kycStatus === 'verified' && (
              <BadgeCheck size={15} className="text-emerald-600 shrink-0" aria-label="ID verified" />
            )}
          </div>
          <div className="text-xs mt-0.5 h-4">
            {partnerTyping ? (
              <span className="text-emerald-500 font-medium flex items-center gap-1">
                typing
                <span className="flex gap-0.5">
                  {[0,1,2].map(i => (
                    <span key={i} className="w-1 h-1 bg-emerald-500 rounded-full inline-block"
                      style={{ animation: `bounce 0.9s ease-in-out ${i*0.2}s infinite` }} />
                  ))}
                </span>
              </span>
            ) : isOnline ? (
              <span className="text-emerald-600 font-medium">Online</span>
            ) : activeStatus ? (
              <span className="text-slate-500">{activeStatus}</span>
            ) : (
              <span className="text-slate-500 flex items-center gap-1">
                {partner?.totalRatings > 0 ? <><Star size={11} className="text-amber-400 fill-amber-400" />{partner.rating?.toFixed(1)} ({partner.totalRatings})</> : 'No reviews yet'}
              </span>
            )}
          </div>
        </div>

        {reviewableParcel && (
          <button onClick={() => setShowRating(true)} className="h-9 px-3 rounded-lg text-[13px] text-kb-600 font-semibold shrink-0 active:bg-kb-50">Leave a review</button>
        )}
        <button onClick={() => setShowSafetyMenu(true)} aria-label="Report or block" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-100 shrink-0">
          <MoreVertical size={19} />
        </button>
      </div>

      {/* ── The deal: where the order is and what to do next ── */}
      {activeParcel && activeParcel.status !== 'open' && (
        <DealPanel key={activeParcel._id} parcel={activeParcel} meId={user._id} onChanged={refreshDeal} />
      )}

      {/* ── Messages — scrollable middle section ── */}
      <div className={`flex-1 overflow-y-auto py-4 space-y-2 ${d ? 'px-6' : 'px-4'}`}>
        {loading && messages.length === 0 && (
          <div className="space-y-3 pt-2" aria-hidden="true">
            {[['w-2/3', false], ['w-1/2', true], ['w-3/5', false], ['w-2/5', true]].map(([w, mine], i) => (
              <div key={i} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`h-10 ${w} rounded-2xl bg-slate-200/70 animate-pulse`} />
              </div>
            ))}
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="text-center py-10 px-6">
            <span className="w-12 h-12 rounded-full bg-white border border-slate-200 text-slate-500 inline-flex items-center justify-center"><ShieldCheck size={20} /></span>
            <p className="mt-3 text-[15px] font-semibold text-slate-900">Say hello</p>
            <p className="mt-1 text-[13px] text-slate-500 leading-relaxed">Agree the pickup point, timing and price here, so there’s a record of what you decided.</p>
          </div>
        )}

        {messages.map((msg, i) => {
          const mine    = isMine(msg);
          const msgDate = new Date(msg.timestamp);
          const prevDate= i > 0 ? new Date(messages[i-1].timestamp) : null;
          const isOffer = msg.type === 'offer';
          const isImg   = msg.type === 'image' && msg.imageUrl;
          const msgTime = format(msgDate, 'h:mm a');

          // Show date separator when day changes
          const showDateSep = i === 0 || !isSameDay(msgDate, prevDate);
          const dateSepLabel = isToday(msgDate) ? 'Today'
            : isYesterday(msgDate) ? 'Yesterday'
            : format(msgDate, 'dd MMM yyyy');

          // Show time bubble when gap > 5 min or different sender
          const prevMine = i > 0 ? isMine(messages[i-1]) : null;
          const showTimeBubble = i === 0
            || showDateSep
            || msgDate - prevDate > 5 * 60 * 1000
            || prevMine !== mine;

          return (
            <div key={msg._id || i} className="animate-fade-in">
              {/* Date separator */}
              {showDateSep && (
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                    {dateSepLabel}
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
              )}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                {isOffer ? (
                  <div className={`max-w-[78%] rounded-2xl border border-kb-200 bg-kb-50 px-4 py-3 space-y-2 ${mine ? 'rounded-br-sm' : 'rounded-bl-sm'}`}>
                    <div className="flex items-center gap-1.5 font-semibold text-kb-700 text-[15px]">
                      <IndianRupee size={14} />Offer: ₹{msg.amount}
                    </div>
                    {msg.parcelId ? (
                      msg.offerStatus === 'accepted' ? (
                        <div className="flex items-center gap-1 text-emerald-600 text-[13px] font-semibold"><Check size={13} /> Deal agreed</div>
                      ) : msg.offerStatus === 'declined' ? (
                        <div className="text-slate-500 text-[13px] font-semibold">Declined</div>
                      ) : msg.offerStatus === 'cancelled' ? (
                        <div className="text-slate-500 text-[13px] font-semibold">Deal cancelled</div>
                      ) : mine ? (
                        <div className="text-slate-500 text-[13px]">Waiting for a reply</div>
                      ) : (
                        <div className="flex gap-2">
                          <button onClick={() => respondToOffer(msg, 'accept')}
                            className="flex-1 flex items-center justify-center gap-1 bg-emerald-600 active:bg-emerald-700 text-white text-[13px] font-semibold h-9 rounded-lg">
                            <Check size={12} /> Accept
                          </button>
                          <button onClick={() => { setOfferAmount(String(msg.amount)); setShowOfferPanel(true); }}
                            className="flex-1 bg-white border border-slate-200 text-slate-700 text-[13px] font-semibold h-9 rounded-lg">
                            Counter
                          </button>
                          <button onClick={() => respondToOffer(msg, 'decline')} aria-label="Decline offer"
                            className="w-9 h-9 bg-white border border-slate-200 text-slate-500 rounded-lg flex items-center justify-center">
                            <X size={14} />
                          </button>
                        </div>
                      )
                    ) : (
                      <p className="text-slate-500 text-xs">Sent from an older app version. Make a new offer to agree a deal.</p>
                    )}
                  </div>
                ) : isImg ? (
                  <div className={`max-w-[72%] rounded-2xl overflow-hidden relative ${mine ? 'rounded-br-sm' : 'rounded-bl-sm'}`}>
                    <img src={msg.imageUrl} alt="sent"
                      className={`w-full object-cover ${msg.sending ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                      style={{ maxHeight: 220 }}
                      onClick={() => !msg.sending && window.open(msg.imageUrl, '_blank')} />
                    {msg.sending && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <svg className="animate-spin h-6 w-6 text-white" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                        </svg>
                      </div>
                    )}
                    {mine && !msg.sending && (
                      <div className="absolute bottom-1 right-2">
                        <Check size={10} className="text-white drop-shadow" />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={`${d ? 'max-w-[62%] whitespace-pre-wrap break-words' : 'max-w-[78%]'} px-3.5 py-2.5 rounded-2xl text-[15px] leading-relaxed
                    ${mine ? 'bg-kb-500 text-white rounded-br-md' : 'bg-white text-slate-900 rounded-bl-md border border-slate-200'}`}>
                    {msg.text}
                  </div>
                )}
              </div>
              {/* Timestamp + read status under message */}
              {(showTimeBubble || i === messages.length - 1) && (
                <div className={`flex items-center gap-1 mt-0.5 ${mine ? 'justify-end pr-1' : 'justify-start pl-1'}`}>
                  <span className="text-[11px] text-slate-400">{msgTime}</span>
                  {mine && !msg.sending && (
                    <span className="text-[11px] text-slate-400">Sent</span>
                  )}
                  {mine && msg.sending && (
                    <span className="text-[11px] text-slate-300">Sending…</span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Partner typing bubble */}
        {partnerTyping && (
          <div className="flex justify-start animate-fade-in">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-1">
              {[0,1,2].map(i => (
                <span key={i} className="w-2 h-2 bg-stone-400 rounded-full"
                  style={{ animation: `bounce 0.9s ease-in-out ${i*0.2}s infinite` }} />
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Offer panel ── */}
      {showOfferPanel && (
        <div className="bg-white border-t border-slate-200 px-4 py-3 shrink-0 animate-slide-up space-y-2">
          {offerParcels.length === 0 ? (
            <p className="text-[13px] text-slate-600">An offer needs an open parcel request. Post a parcel request first, or ask {partner?.name?.split(' ')[0] || 'them'} to post theirs.</p>
          ) : (
            <select value={offerParcelId} onChange={e => setOfferParcelId(e.target.value)} aria-label="Parcel this offer is for"
              className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-[14px] text-slate-800 outline-none focus:border-kb-500">
              {offerParcels.map(p => (
                <option key={p._id} value={p._id}>
                  {(String(p.userId?._id || p.userId) === user._id ? 'Your parcel' : 'Their parcel')}: {p.fromCity} → {p.toCity}, {p.weight} kg
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2 items-center">
          <div className="flex items-center gap-1.5 flex-1 h-11 bg-white border border-slate-200 focus-within:border-kb-500 rounded-xl px-3">
            <span className="text-slate-400 text-[15px] font-semibold">₹</span>
            <input className="flex-1 bg-transparent outline-none text-[15px] font-semibold text-slate-900"
              placeholder="Amount" type="number" min="1"
              value={offerAmount} onChange={e => setOfferAmount(e.target.value)} autoFocus />
          </div>
          <button onClick={sendOffer} disabled={sendingOffer || offerParcels.length === 0} className="h-11 px-4 rounded-xl bg-kb-500 active:bg-kb-600 text-white text-[14px] font-semibold disabled:opacity-50">
            {sendingOffer ? 'Sending…' : 'Send offer'}
          </button>
          <button onClick={() => { setShowOfferPanel(false); setOfferAmount(''); }} aria-label="Cancel offer" className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-100">
            <X size={18} />
          </button>
          </div>
        </div>
      )}

      {/* ── Quick messages ── */}
      <div className="bg-white border-t border-slate-100 px-3 pt-2 pb-0 overflow-x-auto shrink-0 no-scrollbar"
        style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
        <div className="flex gap-1.5 pb-2">
          {['Deal', 'When can you pick up?', 'Thank you', 'Please handle with care',
            'What\'s your ETA?', 'Meet at the station?', 'Is it fragile?', 'Payment on delivery?'
          ].map(msg => (
            <button key={msg} onMouseDown={e => e.preventDefault()}
              onClick={() => sendMessage(msg)}
              className="shrink-0 h-8 px-3 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 rounded-full text-[13px] font-medium transition-colors border border-slate-200 whitespace-nowrap">
              {msg}
            </button>
          ))}
        </div>
      </div>

      {/* ── Input bar — always pinned at bottom ── */}
      <div className="bg-white px-3 py-2.5 flex gap-2 items-end shrink-0">
        {/* Offer button */}
        <button onClick={() => setShowOfferPanel(v => !v)}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors shrink-0 ${
            showOfferPanel ? 'bg-kb-500 text-white' : 'text-slate-500 active:bg-slate-100 hover:bg-slate-100'
          }`} title="Make an offer" aria-label="Make an offer">
          <IndianRupee size={15} />
        </button>

        {/* Image button */}
        <button onClick={() => imageInputRef.current?.click()}
          disabled={sendingImage}
          className="w-11 h-11 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-100 hover:bg-slate-100 transition-colors shrink-0 disabled:opacity-50"
          title="Send photo" aria-label="Send photo">
          {sendingImage ? (
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
          ) : <ImageIcon size={15} />}
        </button>
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />

        {/* Text input */}
        <textarea
          className="flex-1 min-h-[44px] bg-slate-100 border border-transparent focus:bg-white focus:border-kb-500 rounded-3xl px-4 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-500 resize-none outline-none max-h-28 transition-colors"
          placeholder="Message"
          rows={1}
          autoCapitalize="sentences"
          autoCorrect="on"
          enterKeyHint="enter"
          value={text}
          ref={inputRef}
          onChange={e => { setText(prev => autoCapitalise(e.target.value, prev)); emitTyping(); }}
          onKeyDown={handleKey}
        />

        {/* Send button */}
        <button onMouseDown={e => e.preventDefault()} onClick={() => sendMessage()} disabled={!text.trim()}
          aria-label="Send message"
          className="w-11 h-11 rounded-full bg-kb-500 hover:bg-kb-600 active:bg-kb-600 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center transition-colors shrink-0">
          <Send size={18} />
        </button>
      </div>

      {showRating && reviewableParcel && (
        <RatingModal
          partner={partner}
          parcelId={reviewableParcel._id}
          onClose={() => setShowRating(false)}
          onSubmitted={() => setReviewableParcel(null)}
        />
      )}
      {showSafetyMenu && (
        <ReportBlockSheet
          userId={userId}
          userName={partner?.name?.split(' ')[0] || 'this user'}
          isBlocked={false}
          onBlock={() => {}}
          onClose={() => setShowSafetyMenu(false)}
        />
      )}
    </div>
  );

  return d ? <MessagesLayout activeId={userId}>{pane}</MessagesLayout> : pane;
}
