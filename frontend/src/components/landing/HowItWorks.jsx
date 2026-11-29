import { motion as Motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, KeyRound, Star, Train, Check } from 'lucide-react';
import TiltCard from './TiltCard';
import SectionIntro from './SectionIntro';

const Z = (n) => ({ transform: `translateZ(${n}px)` });

// Step 1: a parcel being posted
function ParcelArt() {
  return (
    <div className="relative h-full flex items-center justify-center" style={{ transformStyle: 'preserve-3d' }}>
      <svg viewBox="0 0 200 170" className="w-[78%] h-auto drop-shadow-[0_18px_18px_rgba(194,118,58,0.28)]" style={Z(20)} aria-hidden="true">
        <ellipse cx="100" cy="150" rx="62" ry="10" fill="#C2763A" opacity="0.18" />
        <polygon points="100,38 162,70 100,102 38,70" fill="#FFB07A" />
        <polygon points="38,70 100,102 100,152 38,120" fill="#FF6B0A" />
        <polygon points="162,70 100,102 100,152 162,120" fill="#E85D00" />
        <polygon points="64,54 80,46 142,78 126,86" fill="#FFE8D5" />
        <polygon points="64,54 126,86 126,136 64,104" fill="none" />
        <polygon points="68,84 74,87 74,132 68,129" fill="#FFE8D5" opacity="0.0" />
        <polygon points="118,106 138,96 138,126 118,136" fill="#FFE8D5" opacity="0.85" />
      </svg>
      <span className="absolute left-4 top-5 bg-white border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm" style={Z(46)}>Pickup city</span>
      <span className="absolute right-4 bottom-6 bg-white border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm" style={Z(52)}>Destination</span>
    </div>
  );
}

// Step 2: a verified traveller on your route
function TravellerArt() {
  return (
    <div className="relative h-full flex items-center justify-center" style={{ transformStyle: 'preserve-3d' }}>
      <div className="w-[78%] bg-white border border-slate-200 rounded-2xl p-4 shadow-[0_18px_30px_-14px_rgba(15,23,42,0.25)]" style={Z(18)}>
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-full bg-gradient-to-br from-kb-100 to-kb-200" />
          <span className="flex-1 space-y-1.5"><span className="block h-2.5 rounded bg-slate-200 w-2/3" /><span className="block h-2 rounded bg-slate-100 w-1/2" /></span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-slate-600"><Train size={13} className="text-kb-600" /> Same route as your parcel</div>
      </div>
      <span className="absolute right-3 top-4 inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-sm" style={Z(50)}>
        <ShieldCheck size={13} /> ID verified
      </span>
      <span className="absolute left-3 bottom-4 inline-flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-sm" style={Z(42)}>
        <Star size={12} className="text-amber-400 fill-amber-400" /> Reviews
      </span>
    </div>
  );
}

// Step 3: meeting and confirming with a one-time code
function CodeArt() {
  return (
    <div className="relative h-full flex items-center justify-center" style={{ transformStyle: 'preserve-3d' }}>
      <div className="w-[78%] bg-white border border-slate-200 rounded-2xl p-4 shadow-[0_18px_30px_-14px_rgba(15,23,42,0.25)]" style={Z(18)}>
        <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5"><KeyRound size={13} className="text-kb-600" /> One-time code</p>
        <div className="mt-2.5 grid grid-cols-6 gap-1.5">
          {[0, 1, 2, 3, 4, 5].map(i => <span key={i} className="h-9 rounded-lg border border-slate-300 bg-slate-50 flex items-center justify-center text-slate-300 text-lg font-semibold">•</span>)}
        </div>
      </div>
      <span className="absolute right-3 bottom-4 w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_10px_20px_-6px_rgba(16,185,129,0.6)]" style={Z(56)}><Check size={22} strokeWidth={3} /></span>
    </div>
  );
}

const STEPS = [
  { n: 1, title: 'Post your parcel', body: 'Add the pickup and destination cities, what you are sending and its weight. Travellers on that route can see your request.', Art: ParcelArt },
  { n: 2, title: 'Find a verified traveller', body: 'See who is heading the same way, with ID verification, ratings and reviews. Agree the price and details in the app chat.', Art: TravellerArt },
  { n: 3, title: 'Meet and hand over', body: 'When you meet, the sender shows a one-time code made in the app and the traveller enters it. The delivery code completes the order.', Art: CodeArt },
];

export default function HowItWorks() {
  const reduce = useReducedMotion();
  const container = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.15 } } };
  const item = { hidden: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 36 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } } };

  return (
    <section id="how" className="scroll-mt-16 bg-white border-y border-slate-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <SectionIntro center eyebrow="How Kabutar works" title="Three steps from parcel to doorstep."
          body="Kabutar connects people sending parcels with people already making the trip." />
        <Motion.ol variants={container} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }}
          className="relative mt-14 grid md:grid-cols-3 gap-6 lg:gap-8">
          <span aria-hidden="true" className="hidden md:block absolute top-[110px] left-[16%] right-[16%] border-t-2 border-dashed border-kb-200" />
          {STEPS.map((step) => { const Art = step.Art, { n, title, body } = step; return (
            <Motion.li key={n} variants={item} className="relative">
              <TiltCard className="bg-canvas border border-slate-200 rounded-3xl overflow-hidden" max={7}>
                <div className="h-[220px] bg-gradient-to-b from-[#FFF3E8] to-[#FFF9F4] border-b border-slate-200"><Art /></div>
                <div className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-kb-500 text-white text-[14px] font-semibold flex items-center justify-center">{n}</span>
                    <h3 className="text-[18px] font-semibold text-slate-900">{title}</h3>
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{body}</p>
                </div>
              </TiltCard>
            </Motion.li>
          ); })}
        </Motion.ol>
      </div>
    </section>
  );
}
