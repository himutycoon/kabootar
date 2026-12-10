import { useEffect, useRef, useState, Fragment } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Send, ThumbsUp, ThumbsDown, Train, Plane, Bus, Car, Package, BadgeCheck, RotateCcw, LogIn } from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Sheet } from '../mobile/ui';
import { KabuMark } from './AssistantBubble';

const MODE_ICON = { train: Train, flight: Plane, bus: Bus, car: Car };
const SUGGESTIONS = {
  home: ['Travellers from Delhi to Patna', 'How do pickup codes work?', 'What can I not send?', 'Where is my parcel?'],
  chat: ['How do I make an offer?', 'Should I pay in advance?', 'How do I cancel a deal?', 'How is the parcel handed over?'],
  landing: ['How does Kabutar work?', 'Is it safe?', 'Does Kabutar charge a fee?', 'Show latest trips'],
  login: ['OTP not received', 'How do I sign up?', 'Is it free?', 'Is it safe?'],
};
const GUEST_QUESTIONS = 3;
const storeKey = (uid) => `kabutar_assistant_${uid || 'guest'}`;
const readStore = (uid) => { try { return JSON.parse(sessionStorage.getItem(storeKey(uid)) || '[]'); } catch { return []; } };
const writeStore = (uid, msgs) => { try { sessionStorage.setItem(storeKey(uid), JSON.stringify(msgs.slice(-30))); } catch { /* storage unavailable */ } };
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');

// **bold**, [label](/path) links to app screens, and line breaks. Nothing else is rendered as markup.
function RichText({ text, onLink }) {
  return String(text).split('\n').map((line, li) => (
    <Fragment key={li}>
      {li > 0 && <br />}
      {line.split(/(\[[^\]]+\]\(\/[^)\s]*\)|\*\*[^*]+\*\*)/g).map((part, i) => {
        const link = part.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/);
        if (link) return <button key={i} type="button" onClick={() => onLink(link[2])} className="font-semibold text-orange-600 underline underline-offset-2">{link[1]}</button>;
        const bold = part.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={i} className="font-semibold">{bold[1]}</strong>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </Fragment>
  ));
}

function ResultCard({ card, onOpen }) {
  if (card.kind === 'trip') {
    const Icon = MODE_ICON[card.transport] || Train;
    return (
      <button type="button" onClick={() => onOpen(`/trips?from=${encodeURIComponent(card.from)}&to=${encodeURIComponent(card.to)}`)}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-left active:bg-slate-50">
        <span className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0"><Icon size={16} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[13.5px] font-semibold text-slate-900 truncate">{card.from} → {card.to}</span>
          <span className="flex items-center gap-1 text-[12px] text-slate-500 truncate">
            {fmtDate(card.date)} · {card.traveller}{card.verified && <BadgeCheck size={12} className="text-emerald-600 shrink-0" />}{card.rating ? ` · ★${card.rating}` : ''}
          </span>
        </span>
        <span className="text-right shrink-0">
          <span className="block text-[13.5px] font-bold text-slate-900">₹{card.pricePerKg}<span className="text-[10.5px] font-medium text-slate-400">/kg</span></span>
          <span className="block text-[11px] text-slate-500">Space for {card.kgFree} kg</span>
        </span>
      </button>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(`/parcels?from=${encodeURIComponent(card.from)}&to=${encodeURIComponent(card.to)}`)}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-left active:bg-slate-50">
      <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Package size={16} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[13.5px] font-semibold text-slate-900 truncate">{card.from} → {card.to}</span>
        <span className="block text-[12px] text-slate-500 truncate">{card.weightKg} kg {card.item} · {card.sender}{card.neededBy ? ` · by ${fmtDate(card.neededBy)}` : ''}</span>
      </span>
      <span className="text-[13.5px] font-bold text-slate-900 shrink-0">{card.offeredPrice ? `₹${card.offeredPrice}` : 'Open'}</span>
    </button>
  );
}

// The in-app assistant: answers questions about Kabutar and finds trips and requests
export default function AssistantChat({ onClose, context = 'home' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [messages, setMessages] = useState(() => readStore(user?._id));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { writeStore(user?._id, messages); }, [messages, user?._id]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  const open = (path) => { onClose(); navigate(path); };
  const goLogin = () => { onClose(); navigate('/login', { state: { from: location.pathname } }); };
  // Guests can ask a few questions, then Kabu asks them to log in
  const guestAsked = user ? 0 : messages.filter(m => m.role === 'user').length;
  const showLoginNudge = !user && (guestAsked >= GUEST_QUESTIONS || messages.some(m => m.loginNudge));

  const ask = async (text, base = messages) => {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...base, { role: 'user', content: q }];
    setMessages(next);
    setInput('');
    setFailed(null);
    setBusy(true);
    try {
      const { data } = await api.post('/assistant/chat', {
        messages: next.map(m => ({ role: m.role, content: m.content })),
        page: context,
      }, { timeout: 60000 });
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply, cards: data.cards || [], id: data.id, unsure: data.unsure, loginNudge: data.loginNudge }]);
    } catch (err) {
      setFailed({ text: q, base, message: err.response?.data?.message || "Couldn't reach the assistant. Check your connection." });
      setMessages(base);
    } finally {
      setBusy(false);
    }
  };

  const rate = async (msg, helpful) => {
    if (!msg.id || msg.rated !== undefined) return;
    setMessages(prev => prev.map(m => (m === msg ? { ...m, rated: helpful } : m)));
    api.post('/assistant/feedback', { id: msg.id, helpful }).catch(() => {});
  };

  const reset = () => { setMessages([]); setFailed(null); inputRef.current?.focus(); };

  return (
    <Sheet full title="Kabu AI" onClose={onClose}
      headerLeft={<KabuMark size={34} ring={2} badge={false} />}
      footer={
        <form onSubmit={e => { e.preventDefault(); ask(input); }} className="flex items-center gap-2">
          {messages.length > 0 && (
            <button type="button" onClick={reset} aria-label="New conversation" className="w-11 h-11 rounded-full text-slate-500 active:bg-slate-100 flex items-center justify-center shrink-0"><RotateCcw size={18} /></button>
          )}
          <input ref={inputRef} value={input} onChange={e => setInput(e.target.value.slice(0, 1000))} enterKeyHint="send"
            placeholder="Ask about trips, parcels, codes…" aria-label="Your question"
            className="flex-1 h-11 px-4 rounded-full border border-slate-200 bg-slate-50 text-[15px] outline-none focus:border-orange-400 focus:bg-white" />
          <button type="submit" disabled={!input.trim() || busy} aria-label="Send"
            className="w-11 h-11 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 disabled:opacity-40"><Send size={18} /></button>
        </form>
      }>
      <div className="space-y-3 pb-2">
        {messages.length === 0 && (
          <div className="pt-2">
            <div className="rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 px-4 py-4">
              <div className="flex items-center gap-3">
                <KabuMark size={44} />
                <p className="text-[15px] font-semibold text-slate-900">Hi{user?.name ? ` ${user.name.split(' ')[0]}` : ''}, I'm Kabu.<span className="block text-[13px] font-normal text-slate-600">Kabutar's AI helper</span></p>
              </div>
              <p className="mt-1 text-[13px] text-slate-600 leading-relaxed">Ask me how Kabutar works, find travellers or parcel requests on a route{user ? ', or check on your own parcels and trips' : ''}.</p>
            </div>
            <p className="mt-4 mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Try asking</p>
            <div className="flex flex-wrap gap-2">
              {(SUGGESTIONS[context] || SUGGESTIONS.home).map(s => (
                <button key={s} type="button" onClick={() => ask(s)} className="h-9 px-3.5 rounded-full bg-white border border-slate-200 text-[13px] font-medium text-slate-700 active:bg-slate-50">{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (msg.role === 'user' ? (
          <div key={i} className="flex justify-end">
            <p className="max-w-[82%] px-3.5 py-2.5 rounded-2xl rounded-br-md bg-orange-500 text-white text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
          </div>
        ) : (
          <div key={i} className="flex gap-2 items-start">
            <span className="mt-0.5"><KabuMark size={28} ring={2} spin={false} badge={false} /></span>
            <div className="max-w-[86%] min-w-0 space-y-2">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-md bg-slate-100 text-slate-800 text-[14.5px] leading-relaxed break-words">
                <RichText text={msg.content} onLink={open} />
              </div>
              {msg.cards?.length > 0 && <div className="space-y-1.5">{msg.cards.map(c => <ResultCard key={c.id} card={c} onOpen={open} />)}</div>}
              {msg.id && (
                <div className="flex items-center gap-1 pl-1">
                  {msg.rated === undefined ? (
                    <>
                      <button type="button" onClick={() => rate(msg, true)} aria-label="Helpful" className="w-7 h-7 rounded-full text-slate-400 active:bg-slate-100 flex items-center justify-center"><ThumbsUp size={14} /></button>
                      <button type="button" onClick={() => rate(msg, false)} aria-label="Not helpful" className="w-7 h-7 rounded-full text-slate-400 active:bg-slate-100 flex items-center justify-center"><ThumbsDown size={14} /></button>
                    </>
                  ) : <span className="text-[11.5px] text-slate-400">{msg.rated ? 'Thanks for the feedback' : "Thanks, we'll improve this answer"}</span>}
                </div>
              )}
            </div>
          </div>
        )))}

        {busy && (
          <div className="flex gap-2 items-center">
            <KabuMark size={28} ring={2} badge={false} />
            <span className="px-4 py-3 rounded-2xl rounded-tl-md bg-slate-100 inline-flex gap-1" aria-label="Thinking">
              {[0, 150, 300].map(d => <span key={d} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
            </span>
          </div>
        )}

        {showLoginNudge && !busy && (
          <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 px-4 py-3.5">
            <p className="text-[14.5px] font-semibold text-slate-900">Log in for better answers</p>
            <p className="mt-0.5 text-[13px] text-slate-600 leading-relaxed">Kabu can then check your parcels and trips, follow up on your deals, and answer in more detail.</p>
            <button type="button" onClick={goLogin} className="mt-3 h-10 px-4 rounded-xl bg-orange-500 active:bg-orange-600 text-white text-[14px] font-semibold inline-flex items-center gap-2">
              <LogIn size={16} /> Log in or sign up
            </button>
          </div>
        )}

        {failed && (
          <div className="rounded-xl bg-red-50 border border-red-100 px-3.5 py-3 text-[13px] text-red-700 flex items-center gap-3">
            <span className="flex-1">{failed.message}</span>
            <button type="button" onClick={() => ask(failed.text, failed.base)} className="font-semibold underline">Retry</button>
          </div>
        )}
        <div ref={endRef} />
        <p className="text-center text-[11px] text-slate-400 pt-1">Answers can be wrong. Check details in the app before you agree a deal.</p>
      </div>
    </Sheet>
  );
}
