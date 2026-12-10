// Website traffic: Google Analytics 4 (numbers, campaigns, conversions) and
// Microsoft Clarity (heatmaps, session recordings). Website only — never inside
// the Android app — and off until the IDs are set:
//
//   VITE_GA_ID       = G-XXXXXXXXXX
//   VITE_CLARITY_ID  = abcdefghij
//
// UTM tags on ad links (?utm_source=google&utm_campaign=...) are picked up by GA4
// automatically from the landing URL.
import { Capacitor } from '@capacitor/core';

const GA_ID = import.meta.env.VITE_GA_ID || '';
const CLARITY_ID = import.meta.env.VITE_CLARITY_ID || '';

const enabled = () => typeof window !== 'undefined' && !Capacitor.isNativePlatform();
let started = false;

function addScript(src, id) {
  if (document.getElementById(id)) return;
  const s = document.createElement('script');
  s.id = id;
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function initAnalytics() {
  if (started || !enabled()) return;
  started = true;

  if (GA_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // GA4 "Enhanced measurement" (on for this stream) records page views on every
    // in-app route change by itself, so we don't send our own (that would double-count)
    window.gtag('config', GA_ID);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`, 'ga4-script');
  }

  if (CLARITY_ID) {
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); };
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`, 'clarity-script');
  }
}

// Named clicks we care about: install, search, partner sign-up, ...
// Shows up in GA4 under Reports → Engagement → Events (mark key ones as conversions).
export function trackEvent(name, params = {}) {
  if (!enabled()) return;
  if (GA_ID && window.gtag) window.gtag('event', name, params);
  if (CLARITY_ID && window.clarity) window.clarity('event', name);
}
