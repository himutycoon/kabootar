import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from './smooth';
import { prefersReducedMotion } from './hooks';
import PhoneMockup from './PhoneMockup';

const STEPS = [
  ['search', 'Search a route', 'Enter a pickup and a destination, or post your trip if you are the one travelling.'],
  ['match', 'Match with a traveller', 'See who is heading your way, with ID verification, reviews and the space they can spare.'],
  ['deal', 'Agree in chat', 'Send an offer for your parcel. When the other person accepts, the deal is locked in.'],
  ['code', 'Meet and confirm with a code', 'The sender shows a one-time code made in the app. The traveller enters it to confirm pickup, and again on delivery.'],
  ['done', 'Delivered and reviewed', 'The delivery code completes the order, and both of you can leave a review.'],
];

// A route line drawn as you scroll, with a pigeon flying along it, while the phone moves
// through each step. On phones and for reduced motion it is a simple tappable list instead.
export default function RouteStory() {
  const [pinned] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches && !prefersReducedMotion());
  const [step, setStep] = useState(0);
  const section = useRef(null), path = useRef(null), bird = useRef(null), bar = useRef(null);

  useEffect(() => {
    if (!pinned) return undefined;
    const ctx = gsap.context(() => {
      const p = path.current;
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
      ScrollTrigger.create({
        trigger: section.current, start: 'top top', end: '+=240%', pin: true, anticipatePin: 1,
        onUpdate: (self) => {
          const t = self.progress;
          p.style.strokeDashoffset = `${len * (1 - t)}`;
          const a = p.getPointAtLength(len * t), b = p.getPointAtLength(Math.min(len, len * t + 2));
          const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          bird.current?.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${angle}) scale(1.7)`);
          if (bar.current) bar.current.style.transform = `scaleX(${t})`;
          const idx = Math.min(STEPS.length - 1, Math.floor(t * STEPS.length));
          setStep((s) => (s === idx ? s : idx));
        },
      });
    }, section);
    return () => ctx.revert();
  }, [pinned]);

  const list = (
    <ol className="space-y-2.5">
      {STEPS.map(([, title, body], i) => (
        <li key={title}>
          <button type="button" onClick={() => setStep(i)} aria-current={step === i ? 'step' : undefined}
            className={`w-full text-left rounded-2xl border px-4 py-3.5 transition-all duration-300 ${step === i ? 'bg-white border-kb-200 shadow-[0_10px_30px_-12px_rgba(255,107,10,0.35)]' : 'bg-transparent border-transparent hover:bg-white/60'}`}>
            <span className="flex items-center gap-3">
              <span className={`w-7 h-7 rounded-full text-[13px] font-semibold flex items-center justify-center shrink-0 transition-colors ${step === i ? 'bg-kb-500 text-white' : 'border border-slate-300 text-slate-500'}`}>{i + 1}</span>
              <span className={`text-[16px] font-semibold ${step === i ? 'text-slate-900' : 'text-slate-500'}`}>{title}</span>
            </span>
            <span className={`block overflow-hidden transition-all duration-300 pl-10 text-[14px] leading-relaxed text-slate-600 ${step === i ? 'max-h-24 mt-2 opacity-100' : 'max-h-0 opacity-0'}`}>{body}</span>
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <div>
    <section id="story" ref={section} className="scroll-mt-16 relative overflow-hidden bg-gradient-to-b from-white via-[#FFF8F2] to-white border-y border-slate-200">
      <div className={`max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 ${pinned ? 'h-screen flex items-center' : 'py-20'}`}>
        <div className="w-full grid lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-14 items-center">
          <div>
            <p className="text-[13px] font-semibold tracking-wide uppercase text-kb-600">See it in motion</p>
            <h2 className="mt-2 text-3xl lg:text-[40px] font-semibold tracking-[-0.025em] leading-[1.15] text-slate-900">From a search to a delivered parcel.</h2>
            <div className="mt-8">{list}</div>
            {pinned && (
              <div className="mt-6 h-1 rounded-full bg-slate-200 overflow-hidden max-w-xs">
                <div ref={bar} className="h-full origin-left bg-kb-500" style={{ transform: 'scaleX(0)' }} />
              </div>
            )}
          </div>

          <div className="relative flex items-center justify-center min-h-[560px]">
            {pinned && (
              <svg viewBox="0 0 520 600" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <path d="M70 70 C 20 230, 470 190, 440 380 S 250 530, 460 548" fill="none" stroke="#FFD0AB" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
                <path ref={path} d="M70 70 C 20 230, 470 190, 440 380 S 250 530, 460 548" fill="none" stroke="#FF6B0A" strokeWidth="4" strokeLinecap="round" />
                <g transform="translate(70 70)"><circle r="14" fill="#FF6B0A" opacity="0.15" /><circle r="7" fill="#FF6B0A" /><circle r="2.6" fill="#fff" /></g>
                <g transform="translate(460 548)"><circle r="14" fill="#0F172A" opacity="0.12" /><circle r="7" fill="#0F172A" /><circle r="2.6" fill="#fff" /></g>
                <text x="84" y="52" fontSize="13" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif">Delhi</text>
                <text x="474" y="578" textAnchor="end" fontSize="13" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif">Patna</text>
              </svg>
            )}
            <div className="relative z-10" key={STEPS[step][0]}>
              <div className="animate-fade-in"><PhoneMockup screen={STEPS[step][0]} tilt={pinned} /></div>
            </div>
            {pinned && (
              <svg viewBox="0 0 520 600" className="absolute inset-0 w-full h-full z-20 pointer-events-none" aria-hidden="true">
                {/* pigeon following the line */}
                <g ref={bird} transform="translate(70 70) scale(1.7)">
                  <ellipse cx="0" cy="0" rx="13" ry="8" fill="#A9B4C0" />
                  <circle cx="11" cy="-4" r="6" fill="#8E9BAA" />
                  <path d="M16 -4 L22 -3 L16 -1Z" fill="#F4A261" />
                  <path d="M-2 -3 C -10 -17, 2 -20, 6 -6Z" fill="#7D8998" />
                  <path d="M-12 1 L-21 -2 L-20 4Z" fill="#5F6B7A" />
                  <rect x="-5" y="8" width="11" height="9" rx="1.5" fill="#FF6B0A" />
                </g>
              </svg>
            )}
          </div>
        </div>
        <p className={`text-[12px] text-slate-400 text-center ${pinned ? 'absolute bottom-5 inset-x-0' : 'mt-8'}`}>Illustrative route and screens</p>
      </div>
    </section>
    </div>
  );
}
