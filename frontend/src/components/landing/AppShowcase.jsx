import { motion as Motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { PlayStoreBadge } from '../desktop/BrandLogo';
import PhoneMockup from './PhoneMockup';
import Reveal from './Reveal';

// The real app, three real screens, with a working Play Store badge and a way into the web app
export default function AppShowcase({ onOpenWeb }) {
  const reduce = useReducedMotion();
  const float = (delay) => (reduce ? {} : { animate: { y: [0, -10, 0] }, transition: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay } });

  return (
    <section id="download" className="scroll-mt-16 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
      <div className="relative rounded-[36px] bg-gradient-to-br from-white to-[#FFF3E8] border border-slate-200 overflow-hidden grid lg:grid-cols-[1fr_1.1fr] items-center">
        <div aria-hidden="true" className="absolute -bottom-32 -right-24 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(255,107,10,0.16),transparent_65%)]" />
        <div className="relative p-8 sm:p-12 lg:p-16">
          <h2 className="text-3xl lg:text-[40px] font-semibold tracking-[-0.025em] leading-[1.15] text-slate-900">Take Kabutar wherever you go.</h2>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed max-w-md">
            Discover travellers, post trips and manage parcel requests directly from your phone.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <PlayStoreBadge height={64} />
            <button type="button" onClick={onOpenWeb}
              className="h-12 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
              Open web app <ArrowRight size={16} />
            </button>
          </div>
          <div className="mt-8 hidden sm:flex items-center gap-3">
            <img src="/brand/playstore-qr.svg" alt="QR code linking to Kabutar on Google Play" className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white" loading="lazy" />
            <span className="text-[13px] text-slate-500 leading-snug">Scan with your<br />phone camera</span>
          </div>
        </div>

        <div className="relative px-4 pb-12 lg:py-14 flex items-center justify-center gap-0">
          <Reveal className="hidden md:block -mr-5 mt-12 rotate-[-5deg] opacity-95">
            <Motion.div {...float(0.8)}><PhoneMockup src="/landing/app-find-parcels.jpg" alt="The Kabutar app's Find parcels screen" width={190} /></Motion.div>
          </Reveal>
          <Reveal className="relative z-10">
            <Motion.div {...float(0)}><PhoneMockup src="/landing/app-find-travellers.jpg" alt="The Kabutar app's Find travellers screen" width={250} /></Motion.div>
          </Reveal>
          <Reveal className="hidden md:block -ml-5 mt-16 rotate-[5deg] opacity-95">
            <Motion.div {...float(1.6)}><PhoneMockup src="/landing/app-sign-in.jpg" alt="The Kabutar app's sign-in screen" width={190} /></Motion.div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
