import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import api from '../../lib/api';

const card = 'bg-white border border-slate-200 rounded-2xl';

const uptime = (s) => {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};

export default function AdminSystem() {
  const [sys, setSys] = useState(null);
  const [logs, setLogs] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    api.get('/admin/system').then(r => { setSys(r.data); setFailed(false); }).catch(() => setFailed(true));
    api.get('/admin/activity').then(r => setLogs(r.data.logs)).catch(() => setLogs([]));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 20000); // keep the numbers fresh while this screen is open
    return () => clearInterval(t);
  }, [load]);

  const rows = sys ? [
    { label: 'Server', ok: true, text: `Running for ${uptime(sys.server.uptimeSec)}`, sub: `Node ${sys.server.node} · ${sys.server.memoryMb} MB memory${sys.server.commit ? ` · version ${sys.server.commit}` : ''}` },
    { label: 'Database', ok: sys.database.ok, text: sys.database.ok ? `Connected (${sys.database.latencyMs} ms)` : 'Not responding', sub: sys.database.name },
    { label: 'Sign-in and notifications (Firebase)', ok: sys.firebase.initialised, text: sys.firebase.initialised ? 'Working' : 'Not set up', sub: sys.firebase.initialised ? null : 'FIREBASE_SERVICE_ACCOUNT is missing on the server, so sign-in and push will fail.' },
    { label: 'Live chat connections', ok: true, text: sys.sockets.connected != null ? `${sys.sockets.connected} connected now` : 'Unknown', sub: 'People with the app open right now' },
  ] : [];
  const warnings = sys ? [
    sys.config.promoteEnabled && 'Self-promotion to admin is switched on (ADMIN_PROMOTE_ENABLED). Turn it off once you have your admin account.',
    !sys.config.adminAllowlist && 'No owner allowlist is set. Add ADMIN_PHONES or ADMIN_EMAILS on the server so the right accounts become admin when they sign in.',
  ].filter(Boolean) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-slate-900">System and activity</h2>
          <p className="text-[13px] text-slate-500">Is everything running, and who changed what</p>
        </div>
        <button type="button" onClick={load} aria-label="Refresh" className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 active:bg-slate-100 hover:bg-slate-100"><RefreshCw size={18} /></button>
      </div>

      {failed && <div className={`${card} p-4 text-[14px] text-red-700 border-red-200 bg-red-50`}>Could not reach the server. It may be starting up. Try again in a moment.</div>}

      <div className={`${card} divide-y divide-slate-100 overflow-hidden`}>
        {!sys && !failed && Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse bg-slate-50/60" />)}
        {rows.map(r => (
          <div key={r.label} className="flex items-start gap-3 px-4 py-3.5">
            {r.ok ? <CheckCircle2 size={20} className="text-emerald-600 mt-0.5 shrink-0" /> : <XCircle size={20} className="text-red-600 mt-0.5 shrink-0" />}
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-slate-900">{r.label}</p>
              <p className={`text-[14px] ${r.ok ? 'text-slate-700' : 'text-red-700 font-medium'}`}>{r.text}</p>
              {r.sub && <p className="text-[12px] text-slate-500 mt-0.5 break-words">{r.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      {warnings.map(w => (
        <div key={w} className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
          <p className="text-[13px] text-amber-900">{w}</p>
        </div>
      ))}

      <div className={`${card} overflow-hidden`}>
        <div className="px-4 py-3 border-b border-slate-100">
          <p className="text-[15px] font-semibold text-slate-900">Admin activity</p>
          <p className="text-[12px] text-slate-500">Every change made in this panel, newest first (kept for 6 months)</p>
        </div>
        {!logs ? <div className="h-20 animate-pulse bg-slate-50/60" /> : logs.length === 0 ? (
          <p className="px-4 py-5 text-[13px] text-slate-500">No admin changes recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {logs.map(l => (
              <li key={l._id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold text-slate-900 truncate">{l.admin}</span>
                  <span className="text-[12px] text-slate-400 shrink-0">{formatDistanceToNow(new Date(l.at), { addSuffix: true })}</span>
                </div>
                <p className="text-[13px] text-slate-700 font-mono break-all">{l.action}</p>
                {l.summary && <p className="text-[12px] text-slate-500 break-all">{l.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
