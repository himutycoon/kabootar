import { createElement } from 'react';
import { ArrowRight, MapPinned, Route, Activity, MessageSquare, CalendarDays, Wallet, Inbox, ListChecks } from 'lucide-react';
import TiltCard from './TiltCard';
import Reveal from './Reveal';
import SectionIntro from './SectionIntro';
import PhoneMockup from './PhoneMockup';
import Mascot from './Mascot';

// ── For senders: warm and light, with the real "find a traveller" screen ──
const SEND = [
  [MapPinned,     'Find travellers on your route', 'Search by pickup city, destination and date to see who is heading your way.'],
  [Route,         'Compare available journeys',    'Compare travellers by date, space available, price per kg, verification and reviews.'],
  [MessageSquare, 'Coordinate the handover',       'Agree the pickup point, timing and price in chat, so there is a record of what you decided.'],
  [Activity,      'Follow the process',            'See each parcel move from accepted to picked up, in transit and delivered, using the features in the app.'],
];

export function SenderSection({ onFind }) {
  return (
    <section id="senders" className="scroll-mt-16 relative overflow-hidden bg-gradient-to-b from-canvas to-[#FFF6EC]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-16 items-center">
        <div className="order-2 lg:order-1">
          <SectionIntro eyebrow="For senders" title="Send with someone already going there."
            body="Instead of waiting on a courier route, find a person travelling between the same two cities." />
          <div className="mt-10 grid sm:grid-cols-2 gap-4">
            {SEND.map(([icon, title, body]) => (
              <Reveal key={title} className="h-full">
                <TiltCard className="bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-[0_22px_44px_-20px_rgba(15,23,42,0.28)] transition-shadow">
                  <span className="w-10 h-10 rounded-xl bg-kb-50 text-kb-600 flex items-center justify-center" style={{ transform: 'translateZ(24px)' }}>{createElement(icon, { size: 19 })}</span>
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{body}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
          <button type="button" onClick={onFind}
            className="mt-9 h-12 px-6 rounded-xl bg-kb-500 hover:bg-kb-600 text-white text-[15px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
            Find a traveller <ArrowRight size={17} />
          </button>
        </div>
        <div className="order-1 lg:order-2 relative">
          <div aria-hidden="true" className="absolute inset-[6%] rounded-[48px] bg-gradient-to-br from-kb-100 to-[#FFF0E2] rotate-3" />
          <Reveal className="relative"><PhoneMockup src="/landing/app-find-travellers.jpg" alt="The Kabutar app's Find travellers screen" width={270} /></Reveal>
        </div>
      </div>
    </section>
  );
}

// ── For travellers: bold orange, a clear contrast with the sender section ──
const TRAVEL = [
  [CalendarDays, 'Share your upcoming journey', 'Post a one-off trip, or add several dates for a route you travel regularly.'],
  [Inbox,        'Connect with people sending parcels', 'Review the item type, weight and sender profile before you accept anything.'],
  [Wallet,       'Earn by carrying parcels', 'Set your own price per kg for the space you can spare, subject to platform rules.'],
  [ListChecks,   'Manage your trips', 'Edit a trip, mark it as full, or remove it whenever your plans change.'],
];

export function TravellerSection({ onPost }) {
  return (
    <section id="travellers" className="scroll-mt-16 relative overflow-hidden bg-gradient-to-br from-[#FF7A1F] via-kb-500 to-[#E85D00]">
      <div aria-hidden="true" className="absolute -right-32 -top-32 w-[520px] h-[520px] rounded-full bg-white/10 blur-2xl" />
      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 lg:gap-16 items-center">
        <Reveal className="relative max-w-[520px] mx-auto w-full">
          <div aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72%] aspect-square rounded-full bg-white/20 blur-2xl" />
          <Mascot sizes="(min-width: 1024px) 520px, 90vw" />
        </Reveal>
        <div>
          <SectionIntro light eyebrow="For travellers" title="Earn on journeys you're already taking."
            body="Spare space in your luggage can help someone get a parcel where it needs to go, and cover part of your travel costs." />
          <div className="mt-10 grid sm:grid-cols-2 gap-4">
            {TRAVEL.map(([icon, title, body]) => (
              <Reveal key={title} className="h-full">
                <TiltCard glare="rgba(255,255,255,0.18)" className="rounded-2xl border border-white/25 bg-white/10 backdrop-blur-sm p-6">
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center" style={{ transform: 'translateZ(24px)' }}>{createElement(icon, { size: 19 })}</span>
                  <h3 className="mt-4 text-[15px] font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm text-white/85 leading-relaxed">{body}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
          <button type="button" onClick={onPost}
            className="mt-9 h-12 px-6 rounded-xl bg-white hover:bg-kb-50 text-kb-700 text-[15px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50">
            Post a trip <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
