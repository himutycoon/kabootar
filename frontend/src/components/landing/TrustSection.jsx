import { createElement } from 'react';
import { IdCard, CircleUser, MessageSquare, KeyRound, Route, Flag, ShieldCheck, Star } from 'lucide-react';
import TiltCard from './TiltCard';
import Reveal from './Reveal';
import SectionIntro from './SectionIntro';

// Only things the app really does. No guarantees, certifications or insurance are claimed.
const FEATURES = [
  [IdCard,        'Traveller ID verification', 'Travellers submit a government ID and a selfie, reviewed by our team, before they can post trips.'],
  [CircleUser,    'Verified profiles',         'See ID verification, completed deliveries, ratings, reviews and badges before you hand anything over.'],
  [MessageSquare, 'Secure communication',      'Agree the details in Kabutar chat. Phone numbers are not shared with other users.'],
  [KeyRound,      'OTP-based handover',        'Pickup and delivery are confirmed in person with one-time codes made in the app.'],
  [Route,         'Trip information',          'Travellers share their route and dates, and ticket details such as a PNR, train or flight number, so you can check the trip.'],
  [Flag,          'Report and block',          'Report or block a user from their profile. Reports go to the Kabutar team for review.'],
];

// A shield with the things that protect a handover circling it
function ShieldVisual() {
  const orbit = [[IdCard, 'top-0 left-1/2 -translate-x-1/2'], [KeyRound, 'top-1/2 right-0 -translate-y-1/2'], [MessageSquare, 'bottom-0 left-1/2 -translate-x-1/2'], [Star, 'top-1/2 left-0 -translate-y-1/2']];
  return (
    <div className="relative mx-auto w-[min(78vw,340px)] aspect-square" aria-hidden="true">
      <div className="absolute inset-[8%] rounded-full border border-dashed border-slate-600" />
      <div className="absolute inset-[22%] rounded-full bg-[radial-gradient(circle,rgba(255,107,10,0.28),transparent_70%)]" />
      <div className="absolute inset-0 orbit">
        {orbit.map(([Icon, place], i) => (
          <span key={i} className={`absolute ${place} w-11 h-11 rounded-2xl bg-slate-800 border border-slate-600 text-kb-300 flex items-center justify-center shadow-lg`}>
            <span className="orbit-reverse flex">{createElement(Icon, { size: 20 })}</span>
          </span>
        ))}
      </div>
      <svg viewBox="0 0 120 140" className="absolute inset-[27%] w-[46%] h-[46%] drop-shadow-[0_20px_24px_rgba(255,107,10,0.35)]">
        <defs><linearGradient id="shield" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF8A3D" /><stop offset="1" stopColor="#E85D00" /></linearGradient></defs>
        <path d="M60 6 L108 24 V68 C108 100 86 124 60 134 C34 124 12 100 12 68 V24 Z" fill="url(#shield)" />
        <path d="M60 6 L108 24 V68 C108 100 86 124 60 134 Z" fill="#000" opacity="0.10" />
        <path d="M38 70 L54 86 L84 52" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export default function TrustSection() {
  return (
    <section id="safety" className="scroll-mt-16 relative overflow-hidden bg-[#0B1220]">
      <div aria-hidden="true" className="absolute -top-40 -left-40 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,107,10,0.14),transparent_65%)]" />
      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-12 lg:gap-16 items-center">
          <div>
            <SectionIntro inverted eyebrow="Safety and trust" title="Built for handovers between strangers."
              body="Kabutar connects people who haven't met before, so trust features are part of every step." />
            <div className="mt-10"><ShieldVisual /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {FEATURES.map(([icon, title, body]) => (
              <Reveal key={title} className="h-full">
                <TiltCard glare="rgba(255,255,255,0.07)" className="rounded-2xl border border-slate-700/80 bg-slate-800/40 p-6">
                  <span className="inline-flex" style={{ transform: 'translateZ(24px)' }}>{createElement(icon, { size: 21, className: 'text-kb-300' })}</span>
                  <h3 className="mt-4 text-[15px] font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{body}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
        <p className="mt-10 text-sm text-slate-400 max-w-3xl leading-relaxed">
          <ShieldCheck size={15} className="inline -mt-0.5 mr-1.5 text-slate-400" />
          Kabutar connects people; it does not inspect parcels. Always see what you are carrying, and never accept items you can't verify.
        </p>
      </div>
    </section>
  );
}
