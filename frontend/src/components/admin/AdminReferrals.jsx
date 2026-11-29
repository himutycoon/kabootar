import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { ArrowRight } from 'lucide-react';
import api from '../../lib/api';
import { Sheet } from '../mobile/ui';

const FILTERS = [['', 'All'], ['pending', 'Pending'], ['qualified', 'Rewarded'], ['rejected', 'Rejected']];
const TONE = { pending: 'bg-amber-50 text-amber-700', qualified: 'bg-emerald-50 text-emerald-700', rejected: 'bg-slate-100 text-slate-600' };
const LABEL = { pending: 'Pending', qualified: 'Rewarded', rejected: 'Rejected' };
const card = 'bg-white border border-slate-200 rounded-2xl';
const field = 'w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-[14px] outline-none focus:border-kb-500 focus:ring-4 focus:ring-kb-100';

export default function AdminReferrals() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState(null); // { type: 'reject', referral } | { type: 'points', user }
  const [reason, setReason] = useState('');
  const [delta, setDelta] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get('/admin/referrals', { params: { status, page } })
    .then(r => { setData(r.data); setFailed(false); }).catch(() => setFailed(true)), [status, page]);
  useEffect(() => { load(); }, [load]);

  const close = () => { setSheet(null); setReason(''); setDelta(''); };

  const submit = async () => {
    setBusy(true);
    try {
      if (sheet.type === 'reject') {
        await api.post(`/admin/referrals/${sheet.referral._id}/reject`, { reason });
        toast.success('Referral rejected');
      } else {
        const { data: r } = await api.post(`/admin/users/${sheet.user._id}/points`, { delta: Number(delta), reason });
        toast.success(`Points updated. Balance is now ${r.points}`);
      }
      close(); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not save'); }
    finally { setBusy(false); }
  };

  const counts = data?.counts || {};
  const pointsBtn = (u) => u?._id && (
    <button type="button" onClick={() => setSheet({ type: 'points', user: u })} className="text-[12px] font-semibold text-kb-600 underline underline-offset-2">Points</button>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[18px] font-semibold text-slate-900">Referrals and points</h2>
        <p className="text-[13px] text-slate-500">Who joined with a code, who was rewarded, and manual point corrections.</p>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => { setStatus(k); setPage(1); }} aria-pressed={status === k}
            className={`h-9 px-3.5 rounded-full border text-[13px] font-semibold ${status === k ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>
            {label}{k && counts[k] != null ? ` · ${counts[k]}` : ''}
          </button>
        ))}
      </div>

      {failed && <div className={`${card} p-5 text-[14px] text-red-700 bg-red-50 border-red-200`}>Could not load referrals. Try again in a moment.</div>}
      {!data && !failed && <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className={`${card} h-20 animate-pulse`} />)}</div>}
      {data && data.referrals.length === 0 && <div className={`${card} p-8 text-center text-[14px] text-slate-500`}>No referrals {status ? 'with this status' : 'yet'}.</div>}

      {data && data.referrals.length > 0 && (
        <ul className="space-y-2">
          {data.referrals.map(r => (
            <li key={r._id} className={`${card} px-4 py-3`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14px] font-semibold text-slate-900">{r.referrerId?.name || 'Deleted user'}</span>
                <ArrowRight size={13} className="text-slate-400" />
                <span className="text-[14px] font-semibold text-slate-900">{r.refereeId?.name || 'Deleted user'}</span>
                <span className={`ml-auto text-[11px] font-semibold px-2 py-1 rounded-md ${TONE[r.status]}`}>{LABEL[r.status]}</span>
              </div>
              <p className="mt-1 text-[12px] text-slate-500">
                Code {r.codeUsed} · joined {format(new Date(r.createdAt), 'd MMM yyyy')}
                {r.qualifiedAt ? ` · rewarded ${format(new Date(r.qualifiedAt), 'd MMM yyyy')}` : ''}
                {r.rejectReason ? ` · ${r.rejectReason}` : ''}
              </p>
              <div className="mt-2 flex items-center gap-4">
                {r.status !== 'rejected' && (
                  <button type="button" onClick={() => setSheet({ type: 'reject', referral: r })} className="text-[12px] font-semibold text-red-600 underline underline-offset-2">Reject</button>
                )}
                <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500">Referrer {pointsBtn(r.referrerId)}</span>
                <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500">New user {pointsBtn(r.refereeId)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {data?.pages > 1 && (
        <div className="flex gap-2 justify-center pt-2 items-center">
          <button onClick={() => setPage(p => p - 1)} disabled={page <= 1} className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-sm disabled:opacity-40">Prev</button>
          <span className="text-xs text-slate-500">Page {page} of {data.pages}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={page >= data.pages} className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-sm disabled:opacity-40">Next</button>
        </div>
      )}

      {sheet && (
        <Sheet title={sheet.type === 'reject' ? 'Reject referral' : `Points for ${sheet.user.name}`} onClose={close}
          footer={<button type="button" onClick={submit} disabled={busy || reason.trim().length < 3 || (sheet.type === 'points' && !delta)}
            className="w-full h-12 rounded-xl bg-kb-500 active:bg-kb-600 text-white text-[15px] font-semibold disabled:opacity-50">{busy ? 'Saving…' : sheet.type === 'reject' ? 'Reject referral' : 'Save points change'}</button>}>
          <div className="space-y-3">
            {sheet.type === 'reject' ? (
              <p className="text-[13px] text-slate-600">If this referral was already rewarded, the points are taken back from both people.</p>
            ) : (
              <>
                <p className="text-[13px] text-slate-600">Use a positive number to add points and a negative number to remove them. The change and your reason are recorded.</p>
                <input className={field} type="number" inputMode="numeric" placeholder="e.g. 50 or -50" value={delta} onChange={e => setDelta(e.target.value)} aria-label="Points change" />
              </>
            )}
            <input className={field} placeholder="Reason (required)" value={reason} onChange={e => setReason(e.target.value)} aria-label="Reason" maxLength={160} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
