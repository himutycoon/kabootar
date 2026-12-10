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
      document.documentElement.style.setProperty('--ad-banner-h', `${height || 0}px`);
    });

    await AdMob.showBanner({
      adId: ADMOB_BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: NAV_HEIGHT + bottomInset(),
      isTesting: ADMOB_TESTING,
    });
  } catch (err) {
    console.warn('[ads] AdMob banner failed', err);
  }
}

export function initAds() {
  loadAdSenseScript();
  showNativeBanner();
}
