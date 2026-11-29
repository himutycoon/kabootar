import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Copy, Send, Package, Gift, Share2, Check, Clock } from 'lucide-react';
import api from '../lib/api';
import { readCache, saveCache } from '../lib/offlineCache';
import { copyText, shareInvite } from '../lib/referral';
import { ScreenHeader, ErrorState } from '../components/mobile/ui';
import { m } from '../components/mobile/styles';
import { useDesktopWeb } from '../hooks/useDesktopWeb';
import { PageHeader } from '../components/desktop/ui';

const REASONS = {
  referral_referrer: 'A friend you invited completed a delivery',
  referral_welcome: 'Welcome points for your first delivery',
  reversal: 'Points removed',
  admin_adjustment: 'Adjustment by the Kabutar team',
};
const STATUS = {
  pending:   { label: 'Joined', tone: 'bg-slate-100 text-slate-700', hint: 'Waiting for their first delivery' },
  qualified: { label: 'Rewarded', tone: 'bg-emerald-50 text-emerald-700', hint: 'Points added' },
  rejected:  { label: 'Not eligible', tone: 'bg-slate-100 text-slate-500', hint: '' },
};

export default function ReferPage() {
  const d = useDesktopWeb();
  const location = useLocation();
  const [data, setData] = useState(() => readCache('referrals_me')?.data || null);
  const [failed, setFailed] = useState(false);
  const [entered, setEntered] = useState(location.state?.code || '');
  const [applying, setApplying] = useState(false);

  const load = useCallback(() => api.get('/referrals/me')
    .then(r => { setData(r.data); saveCache('referrals_me', r.data); setFailed(false); })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  const apply = async () => {
    if (!entered.trim()) return;
    setApplying(true);
    try {
      const { data: r } = await api.post('/referrals/apply', { code: entered });
      toast.success(`You joined with ${r.referrerName}'s code`);
      setEntered('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "That code can't be used on this account.");
    } finally { setApplying(false); }
  };

  const body = !data ? (
    failed ? <div className={m.card}><ErrorState onRetry={load} /></div>
           : <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />)}</div>
  ) : (
    <div className="space-y-4">
      {/* Points */}
      <section className={`${m.card} p-5 flex items-center gap-4`}>
        <span className="w-12 h-12 rounded-2xl bg-kb-50 text-kb-600 flex items-center justify-center shrink-0"><Gift size={22} /></span>
        <div className="min-w-0">
          <p className="text-[13px] text-slate-500">Your reward points</p>
          <p className="text-[30px] leading-none font-semibold text-slate-900 mt-1">{(data.points || 0).toLocaleString('en-IN')}</p>
        </div>
        <p className="ml-auto text-[12px] text-slate-500 max-w-[140px] text-right leading-snug">Points raise your badges. They have no cash value.</p>
      </section>

      {/* Code and sharing */}
      <section className={`${m.card} p-5`}>
        <p className="text-[13px] font-semibold text-slate-500">Your referral code</p>
        <div className="mt-2 flex items-center gap-3">
          <p className="flex-1 text-[28px] font-semibold tracking-[0.12em] font-mono text-slate-900 select-all">{data.code}</p>
          <button type="button" onClick={() => copyText(data.code, 'Code copied')} aria-label="Copy code"
            className="w-11 h-11 rounded-xl border border-slate-200 bg-white active:bg-slate-50 hover:bg-slate-50 flex items-center justify-center text-slate-700"><Copy size={18} /></button>
        </div>
        <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
          <button type="button" onClick={() => shareInvite('traveller', data.code, data.shareUrl)} className={`${m.btnPrimary} h-12`}>
            <Send size={16} /> Invite someone travelling
          </button>
          <button type="button" onClick={() => shareInvite('sender', data.code, data.shareUrl)} className={`${m.btnSecondary} h-12`}>
            <Package size={16} /> Invite someone sending
          </button>
        </div>
        <button type="button" onClick={() => copyText(data.shareUrl, 'Link copied')} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-kb-600">
          <Share2 size={14} /> Copy invite link
        </button>
      </section>

      {/* How it works */}
      <section className={`${m.card} p-5`}>
        <p className="text-[15px] font-semibold text-slate-900">How it works</p>
        <ol className="mt-3 space-y-3">
          {[
            'Share your code or link with a friend.',
            'They sign up with it and complete their first delivery, as a sender or a traveller.',
            `You get ${data.config.referrerPoints} points and they get ${data.config.refereePoints}.`,
          ].map((t, i) => (
            <li key={t} className="flex gap-3 text-[14px] text-slate-700">
              <span className="w-6 h-6 rounded-full border border-slate-300 text-[12px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>{t}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[12px] text-slate-500">A code works once, for new accounts only. Points are never given for reviews.</p>
      </section>

      {/* Use a friend's code */}
      {data.referredBy ? (
        <section className={`${m.card} p-4 flex items-center gap-3`}>
          <Check size={18} className="text-emerald-600 shrink-0" />
          <p className="text-[14px] text-slate-700">You joined with {data.referredBy}'s code.</p>
        </section>
      ) : data.canApply && (
        <section className={`${m.card} p-5`}>
          <p className="text-[15px] font-semibold text-slate-900">Have a friend's code?</p>
          <div className="mt-3 flex gap-2">
            <input className={`${m.input} font-mono tracking-wider uppercase`} placeholder="KB-XXXXXX" value={entered} maxLength={12}
              autoCapitalize="characters" autoCorrect="off" onChange={e => setEntered(e.target.value)} aria-label="Friend's referral code" />
            <button type="button" onClick={apply} disabled={applying || !entered.trim()} className={`${m.btnPrimary} px-5`}>{applying ? 'Checking' : 'Apply'}</button>
          </div>
          <p className="mt-2 text-[12px] text-slate-500">Only for new accounts, and only once.</p>
        </section>
      )}

      {/* Stats, only once there is something to show */}
      {data.stats.joined > 0 && (
        <section className={`${m.card} grid grid-cols-3 text-center py-4`}>
          {[['Joined', data.stats.joined], ['Rewarded', data.stats.qualified], ['Points earned', data.stats.pointsEarned]].map(([label, n], i) => (
            <div key={label} className={i === 1 ? 'border-x border-slate-100' : ''}>
              <p className="text-[22px] font-semibold text-slate-900">{n}</p>
              <p className="text-[12px] text-slate-500">{label}</p>
            </div>
          ))}
        </section>
      )}

      {data.referrals.length > 0 && (
        <section>
          <p className="px-1 mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">People you invited</p>
          <ul className={`${m.card} divide-y divide-slate-100 overflow-hidden`}>
            {data.referrals.map(r => {
              const s = STATUS[r.status] || STATUS.pending;
              return (
                <li key={r._id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 text-[14px] font-semibold flex items-center justify-center shrink-0">{r.name[0]?.toUpperCase()}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium text-slate-900 truncate">{r.name}</span>
                    <span className="block text-[12px] text-slate-500 truncate">{s.hint || 'Joined ' + format(new Date(r.createdAt), 'd MMM')}</span>
                  </span>
                  <span className={`text-[11px] font-semibold px-2 py-1 rounded-md inline-flex items-center gap-1 ${s.tone}`}>
                    {r.status === 'pending' ? <Clock size={11} /> : r.status === 'qualified' ? <Check size={11} /> : null}{s.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {data.ledger.length > 0 && (
        <section>
          <p className="px-1 mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Points history</p>
          <ul className={`${m.card} divide-y divide-slate-100 overflow-hidden`}>
            {data.ledger.map(l => (
              <li key={l._id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] text-slate-900">{REASONS[l.reason] || 'Points'}</span>
                  <span className="block text-[12px] text-slate-500">{format(new Date(l.createdAt), 'd MMM yyyy')}</span>
                </span>
                <span className={`text-[15px] font-semibold ${l.delta > 0 ? 'text-emerald-700' : 'text-slate-600'}`}>{l.delta > 0 ? '+' : ''}{l.delta}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );

  return d ? (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Refer a friend" sub="Invite people to Kabutar and earn reward points." />
      {body}
    </div>
  ) : (
    <div className="px-4 pt-1 pb-6">
      <ScreenHeader title="Refer a friend" back />
      {body}
    </div>
  );
}
