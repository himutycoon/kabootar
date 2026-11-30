import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Briefcase, ShieldCheck, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Sheet, Field } from './mobile/ui';
import { m } from './mobile/styles';
import WorkBadge from './WorkBadge';
import { workLabel } from '../lib/workLabel';

// Add a workplace or college badge by verifying a work/college email with a 6-digit code
export default function WorkBadgeSheet({ onClose }) {
  const { user, setUser } = useAuth();
  const [state, setState] = useState(null); // { enabled, badge }
  const [step, setStep] = useState('email'); // email | code
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pendingOrg, setPendingOrg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/work-badge').then(r => setState(r.data)).catch(() => setState({ enabled: false, badge: null, failed: true }));
  }, []);

  const saveUser = (work) => {
    const updated = { ...user, work: work || undefined };
    try { localStorage.setItem('kabootar_user', JSON.stringify(updated)); } catch { /* storage unavailable */ }
    setUser(updated);
  };

  const send = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/work-badge/send', { email });
      setPendingOrg({ org: data.org, kind: data.kind });
      setStep('code');
      toast.success(`Code sent to ${email.trim()}`);
    } catch (err) { toast.error(err.response?.data?.message || 'Could not send the code'); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/work-badge/verify', { code });
      saveUser(data.badge);
      setState(s => ({ ...s, badge: data.badge }));
      toast.success(`${workLabel(data.badge)} added to your profile`);
    } catch (err) { toast.error(err.response?.data?.message || 'Could not verify'); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm('Remove your workplace badge?')) return;
    await api.delete('/work-badge').catch(() => {});
    saveUser(null);
    setState(s => ({ ...s, badge: null }));
    setStep('email'); setEmail(''); setCode('');
  };

  return (
    <Sheet title="Workplace or college badge" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-sky-50 px-4 py-3">
          <ShieldCheck size={20} className="text-sky-600 shrink-0 mt-0.5" />
          <p className="text-[13px] text-slate-700 leading-relaxed">
            Verify your work or college email to show a badge like <b>Works at Infosys</b> or <b>Studies at IIT Delhi</b>. Senders and travellers trust these profiles more. Only the organisation name is shown, never your email.
          </p>
        </div>

        {!state ? <p className="text-[14px] text-slate-500">Loading…</p>
          : state.badge ? (
            <div className="rounded-xl border border-slate-200 px-4 py-4">
              <p className="text-[13px] text-slate-500">Your badge</p>
              <div className="mt-1.5"><WorkBadge work={state.badge} full className="text-[13px] px-2 py-1" /></div>
              <p className="mt-2 text-[12px] text-slate-500">Verified with an email at {state.badge.domain}</p>
              <button type="button" onClick={remove} className="mt-3 h-9 px-3 rounded-lg border border-red-200 text-red-600 text-[13px] font-semibold inline-flex items-center gap-1.5"><Trash2 size={14} /> Remove badge</button>
            </div>
          ) : !state.enabled ? (
            <p className="text-[14px] text-slate-600 rounded-xl border border-slate-200 px-4 py-4">{state.failed ? 'Could not load this right now. Try again in a moment.' : 'Workplace verification is being set up and will be available soon.'}</p>
          ) : step === 'email' ? (
            <>
              <Field label="Work or college email" hint="Personal addresses like Gmail or Yahoo do not count.">
                <input className={m.input} type="email" inputMode="email" autoComplete="email" placeholder="you@company.com"
                  value={email} onChange={e => setEmail(e.target.value.trim().slice(0, 120))} />
              </Field>
              <button type="button" onClick={send} disabled={busy || !email.includes('@')} className={`${m.btnPrimary} w-full`}>
                <Briefcase size={16} /> {busy ? 'Sending…' : 'Send code'}
              </button>
            </>
          ) : (
            <>
              <p className="text-[14px] text-slate-700">We sent a 6-digit code to <b>{email}</b>{pendingOrg ? <> for <b>{pendingOrg.org}</b></> : ''}. It is valid for 15 minutes; check spam if you do not see it.</p>
              <Field label="Code">
                <input className={`${m.input} tracking-[0.4em] text-center text-[18px] font-semibold`} inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              </Field>
              <button type="button" onClick={verify} disabled={busy || code.length !== 6} className={`${m.btnPrimary} w-full`}>{busy ? 'Checking…' : 'Verify and add badge'}</button>
              <button type="button" onClick={() => { setStep('email'); setCode(''); }} className="w-full text-[13px] font-semibold text-slate-500">Use a different email</button>
            </>
          )}
      </div>
    </Sheet>
  );
}
