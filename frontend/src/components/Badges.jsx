import { ShieldCheck, Package, Star, Route, Users, Phone, CheckCircle } from 'lucide-react';
import { Sheet } from './mobile/ui';

const ICONS = { shield: ShieldCheck, package: Package, star: Star, route: Route, users: Users, phone: Phone };

// Tier colours sit alongside a text name everywhere they are explained, so colour is never the only signal
const TIERS = {
  bronze: { name: 'Bronze', mark: 'bg-amber-50 text-amber-700 border-amber-300', bar: 'bg-amber-500' },
  silver: { name: 'Silver', mark: 'bg-slate-100 text-slate-600 border-slate-300', bar: 'bg-slate-500' },
  gold:   { name: 'Gold',   mark: 'bg-yellow-50 text-yellow-700 border-yellow-400', bar: 'bg-yellow-500' },
};
const PLAIN = { mark: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500' };
const EARNED_NOT = 'bg-slate-50 text-slate-300 border-slate-200';

export function BadgeMark({ badge, size = 22, muted = false }) {
  const Icon = ICONS[badge.icon] || ShieldCheck;
  const tone = muted ? EARNED_NOT : (TIERS[badge.tier] || PLAIN).mark;
  return (
    <span className={`inline-flex items-center justify-center rounded-full border shrink-0 ${tone}`} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.55)} strokeWidth={2.3} />
    </span>
  );
}

// A small row of icons for cards and chat; each one is named for screen readers and on hover
export function BadgeRow({ badges, max = 3, size = 20 }) {
  const list = (badges || []).slice(0, max);
  if (!list.length) return null;
  return (
    <span className="inline-flex items-center gap-1 shrink-0" role="list">
      {list.map(b => (
        <span key={b.id} role="listitem" title={`${b.label}${b.tier ? ` (${TIERS[b.tier].name})` : ''}`} className="inline-flex">
          <BadgeMark badge={b} size={size} />
          <span className="sr-only">{b.label}</span>
        </span>
      ))}
    </span>
  );
}

// Badges when the data has them; the plain ID tick for anything cached from before badges existed
export function VerifiedOrBadges({ user, max = 3, size = 20 }) {
  if (user?.badges?.length) return <BadgeRow badges={user.badges} max={max} size={size} />;
  if (user?.kycStatus === 'verified') return <CheckCircle size={Math.round(size * 0.75)} className="text-emerald-600 shrink-0" aria-label="ID verified" />;
  return null;
}

function BadgeItem({ badge }) {
  const tier = TIERS[badge.tier];
  const pct = badge.progress ? Math.max(4, Math.min(100, (badge.progress.current / badge.progress.target) * 100)) : 0;
  return (
    <li className={`flex gap-3 p-3.5 rounded-2xl border ${badge.earned ? 'bg-white border-slate-200' : 'bg-slate-50/70 border-slate-200'}`}>
      <BadgeMark badge={badge} size={40} muted={!badge.earned} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className={`text-[15px] font-semibold ${badge.earned ? 'text-slate-900' : 'text-slate-600'}`}>{badge.label}</p>
          {badge.earned && tier && <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700">{tier.name}</span>}
          {badge.earned && !tier && <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">Earned</span>}
        </div>
        <p className="text-[13px] text-slate-500 mt-0.5">{badge.description}</p>
        {badge.progress && (
          <div className="mt-2.5">
            <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full rounded-full ${badge.earned && tier ? tier.bar : 'bg-kb-500'}`} style={{ width: `${pct}%` }} /></div>
            <p className="mt-1 text-[12px] text-slate-600">{badge.progress.text}</p>
          </div>
        )}
      </div>
    </li>
  );
}

// Everything you can earn: what you have, and how close you are to the rest
export function BadgesSheet({ badges, onClose }) {
  const earned = (badges || []).filter(b => b.earned);
  const next = (badges || []).filter(b => !b.earned);
  return (
    <Sheet title="Your badges" onClose={onClose}>
      {!badges ? <p className="text-[14px] text-slate-500 py-6 text-center">Loading…</p> : (
        <div className="space-y-5">
          {earned.length > 0 && (
            <section>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Earned</p>
              <ul className="space-y-2.5">{earned.map(b => <BadgeItem key={b.id} badge={b} />)}</ul>
            </section>
          )}
          {next.length > 0 && (
            <section>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">{earned.length ? 'Still to earn' : 'How to earn badges'}</p>
              <ul className="space-y-2.5">{next.map(b => <BadgeItem key={b.id} badge={b} />)}</ul>
            </section>
          )}
          <p className="text-[12px] text-slate-500">Badges are worked out from your real activity, so they update by themselves.</p>
        </div>
      )}
    </Sheet>
  );
}
