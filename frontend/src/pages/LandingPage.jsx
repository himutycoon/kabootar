import { createElement, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion as Motion } from 'framer-motion';
import { ArrowRight, Download, Menu, X, Search, Send, MessageSquare, IdCard, Star, KeyRound, Mail, ChevronDown, Check } from 'lucide-react';
import { BrandLogo, PlayStoreBadge } from '../components/desktop/BrandLogo';
import { PLAY_STORE_URL, SUPPORT_EMAIL } from '../lib/links';
import HeroScene from '../components/landing/HeroScene';
import Mascot from '../components/landing/Mascot';
import IndiaMap from '../components/landing/IndiaMap';
import HowItWorks from '../components/landing/HowItWorks';
import TrustSection from '../components/landing/TrustSection';
import { SenderSection, TravellerSection } from '../components/landing/Audience';
import AppShowcase from '../components/landing/AppShowcase';
import Reveal from '../components/landing/Reveal';
import SectionIntro from '../components/landing/SectionIntro';
import CityInput from '../components/CityInput';
import { trackEvent } from '../lib/analytics';
import { startSmoothScroll, scrollToSection } from '../components/landing/smooth';

const NAV = [
  ['how',        'How it works'],
  ['safety',     'Safety'],
  ['senders',    'For senders'],
  ['travellers', 'For travellers'],
  ['partners',   'Become a partner'],
  ['help',       'Help'],
];

const FAQS = [
  ['Who can post a trip?',
   'Anyone with a Kabutar account who completes identity verification: a government ID and a selfie, reviewed by the Kabutar team. Sending a parcel only needs an account.'],
  ['How do I send a parcel?',
   'Search your route to see travellers heading that way, or post a parcel request with the item type, weight and cities. Then chat with the traveller in the app to agree on pickup, timing and price.'],
  ['How is the price decided?',
   'Travellers set a price per kg on each trip, and senders can suggest a price when posting a parcel. The final amount is agreed and paid directly between sender and traveller.'],
  ['How do handovers work?',
   'Meet at the place you agreed in chat. The sender shows a one-time code made in the app and the traveller enters it to confirm pickup. The same happens on delivery, and entering the delivery code completes the order.'],
  ['What shouldn’t I send?',
   'Anything illegal, hazardous, or restricted on the traveller’s mode of transport. Travellers should always see what they are carrying. The Terms list the rules in full.'],
  ['Where is Kabutar available?',
   'Kabutar is rolling out city by city in India. Search your pickup and destination to see who is currently travelling.'],
];

const linkCls = 'relative px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100 after:absolute after:left-3 after:right-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-kb-500 after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:origin-left';

export default function LandingPage() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq]   = useState(0);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);

  useEffect(() => startSmoothScroll(), []);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Hidden on iPhone/iPad (no Play Store there) and after the visitor closes it this session
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const [showAppBar, setShowAppBar] = useState(() => !isIOS && sessionStorage.getItem('kb_app_bar_closed') !== '1');
  const dismissAppBar = () => { sessionStorage.setItem('kb_app_bar_closed', '1'); setShowAppBar(false); };
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');
  const findTraveller = () => { trackEvent('browse_trips'); navigate('/trips'); };
  const install = (where) => () => trackEvent('install_click', { location: where });
  const searchRoute = (e) => {
    e.preventDefault();
    trackEvent('search_route', { from: from || '(any)', to: to || '(any)' });
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    navigate(`/trips${q.toString() ? `?${q}` : ''}`, { state: { from, to } });
  };
  const imTravelling  = (where = 'hero') => { trackEvent('im_travelling', { location: typeof where === 'string' ? where : 'hero' }); navigate('/app', { state: { intent: 'trip' } }); };
  const openWeb       = () => { trackEvent('open_web_app'); navigate('/app'); };
  const go = (id) => (e) => { e?.preventDefault(); setMenuOpen(false); scrollToSection(id); };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-canvas font-inter text-slate-900 antialiased overflow-x-hidden" id="top">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-white focus:text-slate-900 focus:rounded-lg focus:px-4 focus:py-2 focus:shadow-lg">Skip to content</a>

      {/* ── Header ── */}
      <header className={`sticky top-0 z-50 backdrop-blur-md border-b transition-all duration-300 ${scrolled ? 'bg-white/85 border-slate-200 shadow-[0_6px_24px_-16px_rgba(15,23,42,0.25)]' : 'bg-white/60 border-transparent'}`}>
        {/* Phones: the Play Store download is the first thing visitors see */}
        {showAppBar && (
          <div className="lg:hidden bg-[#0F1B33] text-white">
            <div className="px-3 py-2 flex items-center gap-3">
              <img src="/brand/logo-64.png" alt="" width="36" height="36" className="w-9 h-9 rounded-lg bg-white shrink-0" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-[14px] font-semibold truncate">Kabutar app</p>
                <p className="text-[12px] text-slate-300 truncate">Free on Google Play · faster, with alerts</p>
              </div>
              <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={install('top_bar')}
                className="h-9 px-4 rounded-lg bg-kb-500 hover:bg-kb-600 text-white text-[13px] font-semibold flex items-center gap-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
                <Download size={15} /> Install
              </a>
              <button type="button" onClick={dismissAppBar} aria-label="Close"
                className="w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-white shrink-0">
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        <div className={`max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-6 transition-all duration-300 ${scrolled ? 'h-14' : 'h-16'}`}>
          <BrandLogo to="/" />
          <nav className="hidden lg:flex items-center gap-0.5 mx-auto" aria-label="Main">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`} onClick={go(id)} className={linkCls}>{label}</a>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-2.5">
            <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={install('header_desktop')}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white/80 text-sm font-semibold text-slate-800 hover:bg-white hover:border-slate-400 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
              <Download size={16} /> Download app
            </a>
            <button type="button" onClick={openWeb}
              className="h-10 px-4 rounded-lg bg-kb-500 hover:bg-kb-600 text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
              Open web app
            </button>
          </div>
          {!isIOS && <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={install('header_mobile')}
            className="lg:hidden ml-auto h-9 px-3 rounded-lg border border-kb-500 text-kb-600 text-[13px] font-semibold flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
            <Download size={15} /> Get app
          </a>}
          <button type="button" onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen} aria-controls="mobile-menu" aria-label="Menu"
            className={`lg:hidden ${isIOS ? 'ml-auto' : ''} w-10 h-10 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100`}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <AnimatePresence initial={false}>
          {menuOpen && (
            <Motion.div id="mobile-menu" key="menu" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }} className="lg:hidden overflow-hidden border-t border-slate-200 bg-white">
              <div className="px-4 py-3 space-y-1">
                {NAV.map(([id, label]) => (
                  <a key={id} href={`#${id}`} onClick={go(id)} className="block px-3 py-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50">{label}</a>
                ))}
                <div className="grid grid-cols-2 gap-2 pt-2 pb-1">
                  <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={install('mobile_menu')}
                    className="h-11 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 flex items-center justify-center gap-2"><Download size={16} /> Download app</a>
                  <button type="button" onClick={openWeb} className="h-11 rounded-lg bg-kb-500 text-white text-sm font-semibold">Open web app</button>
                </div>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="main">
      {/* ── Hero ── */}
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 w-[620px] h-[620px] rounded-full bg-[radial-gradient(circle,rgba(255,107,10,0.16),transparent_65%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 -left-48 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(255,208,171,0.35),transparent_65%)]" />
        <section className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 lg:pt-16 pb-16 lg:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-200 rounded-full pl-2.5 pr-3.5 py-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-kb-500" /> Every journey can carry a little more
            </span>
            <a href="#partners" onClick={go('partners')}
              className="ml-2 inline-flex items-center gap-1 text-[13px] font-semibold text-kb-600 hover:text-kb-700 align-middle">
              Travel often? Earn with us <ArrowRight size={13} />
            </a>
            {/* Ad visitors decide in seconds: say plainly what this is */}
            <h1 className="mt-6 text-[34px] sm:text-5xl lg:text-[48px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#0F1B33]">
              Send parcels with travellers{' '}
              <span className="text-kb-500">already going your way.</span>
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-snug max-w-[540px]">
              Verified travellers carry your parcel between Indian cities. You agree the price in chat.
            </p>

            {/* Route search: straight to real trips, no sign-up needed to look */}
            <form onSubmit={searchRoute}
              className="mt-5bg-white border border-slate-200 rounded-2xl p-3 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.45)] grid sm:grid-cols-[1fr_1fr_auto] gap-2.5 max-w-[580px]"
              aria-label="Find travellers on your route">
              <CityInput value={from} onChange={setFrom} placeholder="From city" />
              <CityInput value={to} onChange={setTo} placeholder="To city" />
              <button type="submit"
                className="h-11 px-5 rounded-xl bg-kb-500 hover:bg-kb-600 text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
                <Search size={17} /> Search
              </button>
            </form>
            <p className="mt-2.5 text-[13px] text-slate-500">Free to search. Sign up only when you want to chat with a traveller.</p>

            <ol className="mt-6 grid sm:grid-cols-3 gap-2.5 max-w-[580px] text-sm text-slate-700">
              {[
                ['1', 'Find a traveller on your route'],
                ['2', 'Agree pickup and price in chat'],
                ['3', 'Hand over with a one-time code'],
              ].map(([n, t]) => (
                <li key={n} className="flex items-center gap-2.5">
                  <span className="w-6 h-6 shrink-0 rounded-full bg-kb-50 text-kb-600 text-xs font-bold flex items-center justify-center">{n}</span>{t}
                </li>
              ))}
            </ol>

            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={findTraveller}
                className="h-12 px-6 rounded-xl bg-kb-500 hover:bg-kb-600 text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-12px_rgba(255,107,10,0.7)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
                <Search size={17} /> Browse all trips
              </button>
              <button type="button" onClick={imTravelling}
                className="h-12 px-6 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
                <Send size={16} /> I'm Travelling
              </button>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <PlayStoreBadge height={58} source="hero" />
              <span className="text-[13px] text-slate-500 leading-snug">Also on Android.<br />Same account, same trips.</span>
            </div>
          </Reveal>
          <div className="max-w-[580px] w-full mx-auto lg:mx-0">
            <HeroScene />
          </div>
        </section>
      </div>

      {/* ── Feature strip (product facts, not metrics) ── */}
      <section className="border-y border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
          {[
            [IdCard,        'ID-verified travellers'],
            [MessageSquare, 'In-app chat'],
            [KeyRound,      'Pickup & delivery codes'],
            [Star,          'Reviews after delivery'],
          ].map(([icon, label]) => (
            <div key={label} className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              {createElement(icon, { size: 18, className: 'text-kb-500 shrink-0' })} {label}
            </div>
          ))}
        </div>
      </section>

      {/* ── Recruiting: regular travellers as delivery partners ── */}
      <section id="partners" className="scroll-mt-16 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14">
        <div className="relative overflow-hidden rounded-3xl border border-kb-200 bg-gradient-to-br from-kb-50 via-white to-white p-6 sm:p-8 lg:p-10 grid lg:grid-cols-[1.3fr_1fr] gap-6 lg:gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-kb-700 bg-white border border-kb-200 rounded-full px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-kb-500 animate-pulse" /> Now onboarding
            </span>
            <h2 className="mt-4 text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.02em] leading-tight text-[#0F1B33]">
              Travel between cities often? <span className="text-kb-500">Become a Kabutar delivery partner.</span>
            </h2>
            <p className="mt-3 text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-xl">
              We're looking for regular travellers: weekly commuters, students going home, people travelling for work.
              Carry parcels on trips you already take and earn on every delivery. No vehicle, no fixed hours, no fees to join.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={() => { trackEvent('become_partner'); imTravelling('partner_section'); }}
                className="h-12 px-6 rounded-xl bg-kb-500 hover:bg-kb-600 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
                Become a partner <ArrowRight size={16} />
              </button>
              <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Kabutar delivery partner')}`} onClick={() => trackEvent('partner_contact')}
                className="h-12 px-6 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
                <Mail size={16} /> Talk to us
              </a>
            </div>
          </div>
          <ul className="grid gap-3">
            {[
              ['You set the price', 'Choose your price per kg and which parcels you take.'],
              ['Travel your usual route', 'Post your trip once and senders on that route find you.'],
              ['Safe handovers', 'ID-verified accounts and a one-time code at pickup and delivery.'],
              ['Build your reputation', 'Reviews after each delivery bring you more requests.'],
            ].map(([t, b]) => (
              <li key={t} className="flex gap-3 bg-white/80 border border-slate-200 rounded-xl p-3.5">
                <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-kb-500 text-white flex items-center justify-center"><Check size={14} strokeWidth={3} /></span>
                <span>
                  <span className="block text-[14.5px] font-semibold text-slate-900">{t}</span>
                  <span className="block text-[13.5px] text-slate-600 leading-snug">{b}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Explain how it works before the map, so new visitors get it sooner */}
      <HowItWorks />
      <IndiaMap />
      <TrustSection />
      <SenderSection onFind={findTraveller} />
      <TravellerSection onPost={() => imTravelling('traveller_section')} />
      <AppShowcase onOpenWeb={openWeb} />

      {/* ── Help ── */}
      <section id="help" className="scroll-mt-16 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-20 lg:pb-28 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-16">
        <div>
          <SectionIntro eyebrow="Help" title="Questions, answered." body="Can't find what you need? Write to the Kabutar team." />
          <a href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-8 inline-flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100">
            <span className="w-9 h-9 rounded-lg bg-kb-50 text-kb-600 flex items-center justify-center"><Mail size={17} /></span>
            <span>
              <span className="block text-xs text-slate-500">Email support</span>
              <span className="block text-sm font-semibold text-slate-900">{SUPPORT_EMAIL}</span>
            </span>
          </a>
        </div>
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map(([q, a], i) => (
            <div key={q}>
              <button type="button" onClick={() => setOpenFaq(openFaq === i ? -1 : i)} aria-expanded={openFaq === i} aria-controls={`faq-${i}`}
                className="w-full flex items-center justify-between gap-6 py-5 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-100 rounded-lg">
                <span className="text-[15px] font-semibold text-slate-900">{q}</span>
                <ChevronDown size={18} className={`text-slate-500 shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {openFaq === i && (
                  <Motion.div id={`faq-${i}`} key="a" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                    <p className="pb-5 -mt-1 text-[15px] text-slate-600 leading-relaxed pr-10">
                      {a}
                      {i === 4 && <> <button type="button" onClick={() => navigate('/terms')} className="text-kb-600 font-medium hover:underline">Read the Terms</button>.</>}
                    </p>
                  </Motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </section>

      {/* ── About ── */}
      <section id="about" className="scroll-mt-16 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-20 lg:pb-28">
        <Reveal className="relative overflow-hidden rounded-[32px] bg-[#0F1B33] px-6 sm:px-12 py-14 lg:py-16 text-center">
          <div aria-hidden="true" className="hidden xl:block absolute right-2 bottom-2 w-[250px] pointer-events-none"><Mascot float tilt={false} sizes="250px" /></div>
          <div aria-hidden="true" className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-[radial-gradient(circle,rgba(255,107,10,0.3),transparent_70%)]" />
          <div className="relative">
            <p className="text-[13px] font-semibold tracking-wide uppercase text-kb-300">About Kabutar</p>
            <h2 className="mt-3 text-3xl lg:text-[40px] font-semibold tracking-[-0.025em] leading-[1.15] text-white max-w-2xl mx-auto">Parcels travel the way people already do.</h2>
            <p className="mt-4 text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
              Kabutar connects people travelling between Indian cities with people who need parcels sent along the same route. Made in India.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <button type="button" onClick={findTraveller} className="h-12 px-6 rounded-xl bg-kb-500 hover:bg-kb-600 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kb-200">
                <Search size={17} /> Find a Traveller
              </button>
              <button type="button" onClick={() => imTravelling('about')} className="h-12 px-6 rounded-xl border border-slate-600 hover:bg-white/5 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30">
                I'm Travelling <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </Reveal>
      </section>
      </main>

      {/* ── Footer ── */}
      <footer className="bg-slate-950 text-slate-400">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div>
            <BrandLogo to="/" inverted />
            <p className="mt-4 text-sm leading-relaxed max-w-xs">
              Kabutar connects people travelling between Indian cities with people who need parcels sent along the same route.
            </p>
            <PlayStoreBadge height={52} className="mt-4" source="footer" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Company</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><a href="#about" onClick={go('about')} className="hover:text-white transition-colors">About</a></li>
              <li><a href="#how" onClick={go('how')} className="hover:text-white transition-colors">How it works</a></li>
              <li><a href="#safety" onClick={go('safety')} className="hover:text-white transition-colors">Safety</a></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Product</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><a href="#senders" onClick={go('senders')} className="hover:text-white transition-colors">For senders</a></li>
              <li><a href="#travellers" onClick={go('travellers')} className="hover:text-white transition-colors">For travellers</a></li>
              <li><button type="button" onClick={openWeb} className="hover:text-white transition-colors">Open web app</button></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Support</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><a href="#help" onClick={go('help')} className="hover:text-white transition-colors">Help</a></li>
              <li><a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white transition-colors break-all">Contact</a></li>
              <li><a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white transition-colors break-all">{SUPPORT_EMAIL}</a></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Legal</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><button type="button" onClick={() => navigate('/privacy')} className="hover:text-white transition-colors">Privacy Policy</button></li>
              <li><button type="button" onClick={() => navigate('/terms')} className="hover:text-white transition-colors">Terms and Conditions</button></li>
              <li><button type="button" onClick={() => navigate('/delete-account')} className="hover:text-white transition-colors">Delete account</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 text-xs text-slate-500">
            © {new Date().getFullYear()} Kabutar. Made in India.
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}
