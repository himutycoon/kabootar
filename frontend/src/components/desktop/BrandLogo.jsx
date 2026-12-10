import { trackEvent } from '../../lib/analytics';
import { Link } from 'react-router-dom';
import { PLAY_STORE_URL } from '../../lib/links';

export function BrandLogo({ to = '/', size = 32, inverted = false }) {
  return (
    <Link to={to} className="flex items-center shrink-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-kb-500" aria-label="Kabutar home">
      <img src={inverted ? '/brand/wordmark-light.png' : '/brand/wordmark.png'} alt="Kabutar"
        style={{ height: Math.round(size * 0.95), width: 'auto' }} />
    </Link>
  );
}

// Official Google Play badge (hosted locally). The PNG ships with Google's
// required clear-space padding baked in, so it renders slightly larger than its
// visible artwork.
export function PlayStoreBadge({ height = 56, className = '', source = 'badge' }) {
  return (
    <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('install_click', { location: source })}
      className={`inline-block shrink-0 -ml-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-kb-500 ${className}`}
      aria-label="Get Kabutar on Google Play">
      <img src="/brand/google-play-badge.png" alt="Get it on Google Play"
        style={{ height, width: 'auto' }} loading="lazy" />
    </a>
  );
}
