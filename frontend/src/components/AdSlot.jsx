import { useEffect, useRef } from 'react';
import { ADSENSE_CLIENT, webAdsEnabled } from '../lib/ads';

// AdSense display unit for the website. Renders nothing in the Android app
// or when VITE_ADSENSE_CLIENT is not set.
// `slot` is the data-ad-slot number from AdSense → Ads → By ad unit.
export default function AdSlot({ slot = import.meta.env.VITE_ADSENSE_SLOT, className = '' }) {
  const ref = useRef(null);
  const enabled = webAdsEnabled() && !!slot;

  useEffect(() => {
    if (!enabled || !ref.current || ref.current.dataset.adsbygoogleStatus) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* ad blocked */ }
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className={`overflow-hidden ${className}`} aria-label="Advertisement">
      <ins ref={ref} className="adsbygoogle" style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true" />
    </div>
  );
}
