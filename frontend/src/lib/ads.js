// Ads: Google AdSense on the website, Google AdMob in the Android app.
// Everything stays off until the matching env variable is set, so builds
// without IDs behave exactly as before.
//
//   VITE_ADSENSE_CLIENT   = ca-pub-XXXXXXXXXXXXXXXX     (website)
//   VITE_ADMOB_BANNER_ID  = ca-app-pub-XXXX/YYYY        (Android banner unit)
//   VITE_ADMOB_TESTING    = false                       (only for the real release build)
import { Capacitor } from '@capacitor/core';

export const ADSENSE_CLIENT = import.meta.env.VITE_ADSENSE_CLIENT || '';
const ADMOB_BANNER_ID = import.meta.env.VITE_ADMOB_BANNER_ID || '';
const ADMOB_TESTING = import.meta.env.VITE_ADMOB_TESTING !== 'false';

const isNative = () => Capacitor.isNativePlatform();

export const webAdsEnabled = () => !isNative() && !!ADSENSE_CLIENT;

// Height of the bottom nav bar in Layout.jsx (h-16), so the banner sits above it.
const NAV_HEIGHT = 64;

function loadAdSenseScript() {
  if (!webAdsEnabled() || document.getElementById('adsense-script')) return;
  const s = document.createElement('script');
  s.id = 'adsense-script';
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
  document.head.appendChild(s);
}

// Bottom safe-area inset in CSS px (gesture bar), read via a probe element.
function bottomInset() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  probe.remove();
  return Math.round(px);
}

async function showNativeBanner() {
  if (!isNative() || !ADMOB_BANNER_ID) return;
  try {
    const { AdMob, BannerAdPosition, BannerAdSize, BannerAdPluginEvents } =
      await import('@capacitor-community/admob');
    await AdMob.initialize({ initializeForTesting: ADMOB_TESTING });

    // Reserve space under the content so the banner never hides the last item.
    AdMob.addListener(BannerAdPluginEvents.SizeChanged, ({ height }) => {
      bannerHeight = height || 0;
      applyBannerSpace();
    });

    await AdMob.showBanner({
      adId: ADMOB_BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: NAV_HEIGHT + bottomInset(),
      isTesting: ADMOB_TESTING,
    });
    admob = AdMob;
    bannerShown = true;
    syncBanner();
  } catch (err) {
    console.warn('[ads] AdMob banner failed', err);
  }
}

// ── Hiding the banner where it would get in the way ──────────────────────────
// The native banner floats above the WebView, so it would cover a chat box, the
// keyboard area or a form's buttons. Callers register reasons; any reason hides it.
let admob = null;
let bannerShown = false;   // shown at least once (so it exists to hide/resume)
let bannerVisible = true;
let bannerHeight = 0;
const hideReasons = new Set();

function applyBannerSpace() {
  const h = bannerVisible && bannerShown ? bannerHeight : 0;
  document.documentElement.style.setProperty('--ad-banner-h', `${h}px`);
}

function syncBanner() {
  const want = hideReasons.size === 0;
  if (!admob || !bannerShown || want === bannerVisible) return applyBannerSpace();
  bannerVisible = want;
  applyBannerSpace();
  (want ? admob.resumeBanner() : admob.hideBanner()).catch(() => {});
}

export function setBannerHidden(reason, hidden) {
  if (hidden) hideReasons.add(reason); else hideReasons.delete(reason);
  syncBanner();
}

// Any open dialog or full-screen overlay (sheets, photo viewer, onboarding, splash)
// hides the banner, which would otherwise sit on top of its buttons
function watchOverlays() {
  const OVERLAY = '[role="dialog"], [aria-modal="true"], .fixed.inset-0';
  let queued = false;
  const check = () => {
    queued = false;
    const open = [...document.querySelectorAll(OVERLAY)].some(el => el.getClientRects().length > 0);
    setBannerHidden('overlay', open);
  };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(check); } })
    .observe(document.body, { childList: true, subtree: true });
  check();
}

export function initAds() {
  loadAdSenseScript();
  if (isNative() && ADMOB_BANNER_ID) watchOverlays();
  showNativeBanner();
}
