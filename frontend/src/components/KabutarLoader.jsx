/**
 * KabutarLoader — animated flying pigeon used for all loading states (full-page waits add rotating quotes).
 * Props:
 *   size    (number, default 56) — scale of the bird (drawn about 1.75× this wide)
 *   text    (string | null)      — caption below the bird; null = no text
 *   fullPage (bool, default false) — centres inside full viewport height
 */
import LoadingQuotes from './LoadingQuotes';
import Pigeon from './Pigeon';

export default function KabutarLoader({ size = 56, text = 'Loading…', fullPage = false }) {
  const wrapper = fullPage
    ? 'flex flex-col items-center justify-center min-h-[60vh] gap-4'
    : 'flex flex-col items-center justify-center py-10 gap-3';

  return (
    <div className={wrapper}>
      <Pigeon size={Math.round(size * 1.75)} />

      {text && (
        <p className="text-stone-400 text-sm font-medium" style={{ animation: 'fadeIn 0.4s ease' }}>
          {text}
        </p>
      )}
      {/* Full-screen waits get rotating friendly lines once they last more than a moment */}
      {fullPage && !text && (
        <LoadingQuotes className="h-5 px-6 text-center text-slate-500 text-[14px] font-medium" />
      )}
    </div>
  );
}
