import { Check, KeyRound, Star, Search, MessageCircle, Package } from 'lucide-react';
import TiltSurface from './TiltSurface';

// Illustrative app screens in a phone frame: they show how the app works, not real people or numbers.
function Bar({ title }) {
  return (
    <div className="px-4 pt-2.5 pb-2 flex items-center gap-2 border-b border-slate-100 bg-white">
      <img src="/brand/logo-64.png" alt="" className="w-5 h-5 rounded-md" />
      <span className="text-[12px] font-bold text-slate-900">{title}</span>
    </div>
  );
}

const Avatar = () => <span className="w-8 h-8 rounded-full bg-slate-100 shrink-0" />;
const Line = ({ w }) => <span className={`block h-2 rounded bg-slate-200 ${w}`} />;

function Search_() {
  return (
    <>
      <Bar title="Find a traveller" />
      <div className="p-3 space-y-2.5">
        <div className="bg-white border border-slate-200 rounded-2xl p-2.5 space-y-1.5">
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-2 text-[11px] text-slate-900 font-medium"><span className="w-1.5 h-1.5 rounded-full bg-kb-500" /> Delhi</div>
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-2 text-[11px] text-slate-900 font-medium"><span className="w-1.5 h-1.5 rounded-full bg-slate-900" /> Patna</div>
          <div className="bg-kb-500 text-white text-[11px] font-semibold text-center rounded-lg py-2 flex items-center justify-center gap-1.5"><Search size={12} /> Find travellers</div>
        </div>
        {[0, 1].map(i => (
          <div key={i} className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center gap-2.5">
            <Avatar />
            <div className="flex-1 space-y-1.5"><Line w="w-2/3" /><Line w="w-1/2" /></div>
            <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 rounded px-1.5 py-0.5">ID verified</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Match() {
  return (
    <>
      <Bar title="Traveller" />
      <div className="p-3 space-y-2.5">
        <div className="bg-white border border-slate-200 rounded-2xl p-3">
          <div className="flex items-center gap-2.5"><Avatar /><div className="flex-1 space-y-1.5"><Line w="w-1/2" /><Line w="w-1/3" /></div><Check size={14} className="text-emerald-600" /></div>
          <p className="mt-3 text-[13px] font-semibold text-slate-900">Delhi → Patna</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Train · space for your parcel</p>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <span className="h-8 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-800 flex items-center justify-center gap-1"><MessageCircle size={11} /> Chat</span>
            <span className="h-8 rounded-lg bg-kb-500 text-white text-[11px] font-semibold flex items-center justify-center">View trip</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center gap-2.5"><Package size={14} className="text-kb-600" /><Line w="w-2/3" /></div>
      </div>
    </>
  );
}

function Deal() {
  return (
    <>
      <Bar title="Chat" />
      <div className="p-3 space-y-2">
        <div className="max-w-[78%] bg-white border border-slate-200 rounded-2xl rounded-bl-md px-3 py-2 text-[11px] text-slate-800">Can you carry this on the 12th?</div>
        <div className="ml-auto max-w-[78%] bg-kb-500 text-white rounded-2xl rounded-br-md px-3 py-2 text-[11px]">Yes, I can take it.</div>
        <div className="max-w-[80%] rounded-2xl border border-kb-200 bg-kb-50 px-3 py-2.5 space-y-2">
          <p className="text-[12px] font-semibold text-kb-700">Offer: ₹300</p>
          <div className="flex gap-1.5">
            <span className="flex-1 h-7 rounded-lg bg-emerald-600 text-white text-[10px] font-semibold flex items-center justify-center gap-1"><Check size={10} /> Accept</span>
            <span className="flex-1 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 text-[10px] font-semibold flex items-center justify-center">Counter</span>
          </div>
        </div>
      </div>
    </>
  );
}

function Code() {
  return (
    <>
      <Bar title="Handover" />
      <div className="p-3 space-y-2.5">
        <div className="flex gap-1">{['Deal', 'Pickup', 'Delivery', 'Done'].map((s, i) => (
          <div key={s} className="flex-1"><span className={`block h-1 rounded-full ${i < 2 ? 'bg-kb-500' : 'bg-slate-200'}`} /><span className={`block mt-1 text-[8px] font-semibold ${i === 1 ? 'text-slate-900' : 'text-slate-400'}`}>{s}</span></div>
        ))}</div>
        <p className="text-[10px] text-slate-600 leading-snug">When you meet, the sender shows the one-time code. Enter it to confirm pickup.</p>
        <div className="grid grid-cols-6 gap-1">{[1, 2, 3, 4, 5, 6].map(i => <span key={i} className="h-9 rounded-lg border border-slate-300 bg-white flex items-center justify-center text-[15px] font-semibold text-slate-300">•</span>)}</div>
        <div className="bg-kb-500 text-white text-[11px] font-semibold text-center rounded-lg py-2.5 flex items-center justify-center gap-1.5"><KeyRound size={12} /> Verify pickup code</div>
      </div>
    </>
  );
}

function Done() {
  return (
    <>
      <Bar title="Delivered" />
      <div className="p-4 text-center">
        <span className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center"><Check size={24} /></span>
        <p className="mt-3 text-[14px] font-semibold text-slate-900">Delivery complete</p>
        <p className="text-[10px] text-slate-500 mt-1">How was it? Leave a review.</p>
        <div className="mt-3 flex justify-center gap-1">{[1, 2, 3, 4, 5].map(i => <Star key={i} size={20} className="text-amber-400 fill-amber-400" />)}</div>
        <div className="mt-4 bg-kb-500 text-white text-[11px] font-semibold rounded-lg py-2.5">Post review</div>
      </div>
    </>
  );
}

const SCREENS = { search: Search_, match: Match, deal: Deal, code: Code, done: Done };

// The phone. `screen` picks what is on it; `tilt` makes it lean towards the pointer.
export default function PhoneMockup({ screen = 'search', tilt = true, className = '' }) {
  const Screen = SCREENS[screen] || Search_;
  return (
    <TiltSurface max={9} enabled={tilt} className={`${className} [perspective:1100px]`}>
      <div aria-hidden="true"
        className="mx-auto w-[250px] sm:w-[270px] rounded-[40px] bg-slate-900 p-2.5 transition-transform duration-200 ease-out will-change-transform shadow-[0_40px_70px_-25px_rgba(15,23,42,0.5)]"
        style={{ transform: 'rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))', transformStyle: 'preserve-3d' }}>
        <div className="relative rounded-[31px] bg-[#FAF9F7] overflow-hidden h-[500px] sm:h-[530px]">
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[72px] h-[18px] rounded-full bg-slate-900 z-10" />
          <div className="pt-6 h-full">
            <Screen />
          </div>
          {/* glass reflection that follows the pointer */}
          <div className="pointer-events-none absolute inset-0 rounded-[31px] opacity-60"
            style={{ background: 'radial-gradient(circle at var(--gx,50%) var(--gy,20%), rgba(255,255,255,0.35), transparent 55%)' }} />
        </div>
      </div>
    </TiltSurface>
  );
}
