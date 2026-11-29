import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../lib/api';

const PERIODS = [[7, '7 days'], [14, '14 days'], [30, '30 days'], [90, '90 days']];
const METRICS = [
  ['users', 'New users'], ['trips', 'New trips'], ['parcels', 'New parcels'], ['completed', 'Deliveries completed'],
];

const card = 'bg-white border border-slate-200 rounded-2xl';

export default function AdminInsights() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [metric, setMetric] = useState('users');
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    let live = true;
    api.get('/admin/analytics', { params: { days } })
      .then(r => { if (live) { setData(r.data); setError(false); } })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [days]);

  const pick = (d) => { setData(null); setError(false); setDays(d); };

  const download = async (type) => {
    setExporting(type);
    try {
      const r = await api.get(`/admin/export/${type}`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = `kabutar-${type}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch { toast.error('Could not export. Try again'); }
    finally { setExporting(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap print:hidden">
        <div>
          <h2 className="text-[18px] font-semibold text-slate-900">Insights and reports</h2>
          <p className="text-[13px] text-slate-500">How Kabutar is being used</p>
        </div>
        <div role="tablist" className="flex p-1 bg-slate-100 rounded-xl">
          {PERIODS.map(([d, label]) => (
            <button key={d} type="button" role="tab" aria-selected={days === d} onClick={() => pick(d)}
              className={`px-3 h-8 rounded-lg text-[13px] font-semibold ${days === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
      </div>
      <p className="hidden print:block text-[13px] text-slate-600">Kabutar report · last {days} days · generated {format(new Date(), 'd MMM yyyy, h:mm a')}</p>

      {error ? (
        <div className={`${card} p-6 text-center text-[14px] text-slate-600`}>Could not load the report. Check the connection and try again.</div>
      ) : !data ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className={`${card} h-20 animate-pulse`} />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Kpi label="New users" value={data.totals.users} />
            <Kpi label="New trips" value={data.totals.trips} />
            <Kpi label="New parcel requests" value={data.totals.parcels} />
            <Kpi label="Deals agreed" value={data.totals.accepted} sub={data.acceptRate != null ? `${data.acceptRate}% of requests` : null} />
            <Kpi label="Deliveries completed" value={data.totals.completed} sub={data.completionRate != null ? `${data.completionRate}% of deals` : null} />
            <Kpi label="Messages sent" value={data.totals.messages} sub={`${data.totals.offers} offers`} />
            <Kpi label="Friends who joined with a code" value={data.totals.referralsJoined ?? 0} />
            <Kpi label="Referrals rewarded" value={data.totals.referralsQualified ?? 0} />
          </div>

          <div className={`${card} p-4`}>
            <div className="flex items-center justify-between gap-3 flex-wrap print:hidden">
              <p className="text-[15px] font-semibold text-slate-900">Per day</p>
              <div className="flex gap-1.5 flex-wrap">
                {METRICS.map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setMetric(k)} aria-pressed={metric === k}
                    className={`h-8 px-3 rounded-full border text-[12px] font-semibold ${metric === k ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>{label}</button>
                ))}
              </div>
            </div>
            <BarChart series={data.series} metric={metric} label={METRICS.find(m => m[0] === metric)[1]} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className={`${card} p-4`}>
              <p className="text-[15px] font-semibold text-slate-900">Speed</p>
              <p className="mt-2 text-[28px] font-semibold text-slate-900">{data.avgDeliveryHours != null ? `${data.avgDeliveryHours} h` : 'No data'}</p>
              <p className="text-[13px] text-slate-500">Average time from deal agreed to delivery complete</p>
            </div>
            <RankList title="Where users are" rows={data.topCities.map(c => ({ key: c.city, label: c.city, count: c.count }))} unit="users" />
            <RankList title="Busiest trip routes" rows={data.topTripRoutes.map(r => ({ key: `${r.from}-${r.to}`, label: <>{r.from} <ArrowRight size={12} className="inline text-slate-400" /> {r.to}</>, count: r.count }))} unit="trips" />
            <RankList title="Most requested parcel routes" rows={data.topParcelRoutes.map(r => ({ key: `${r.from}-${r.to}`, label: <>{r.from} <ArrowRight size={12} className="inline text-slate-400" /> {r.to}</>, count: r.count }))} unit="parcels" />
          </div>
        </>
      )}

      <div className={`${card} p-4 print:hidden`}>
        <p className="text-[15px] font-semibold text-slate-900">Download your data</p>
        <p className="text-[13px] text-slate-500 mt-0.5">Spreadsheet files (CSV) of everything in the app. Each download is recorded in the activity log.</p>
        <div className="mt-3 flex gap-2 flex-wrap">
          {[['users', 'Users'], ['trips', 'Trips'], ['parcels', 'Parcels'], ['referrals', 'Referrals']].map(([k, label]) => (
            <button key={k} type="button" onClick={() => download(k)} disabled={!!exporting}
              className="h-10 px-4 rounded-xl border border-slate-200 bg-white active:bg-slate-50 text-[14px] font-semibold text-slate-800 inline-flex items-center gap-2 disabled:opacity-50">
              <Download size={15} /> {exporting === k ? 'Preparing…' : label}
            </button>
          ))}
          <button type="button" onClick={() => window.print()}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white active:bg-slate-50 text-[14px] font-semibold text-slate-800 inline-flex items-center gap-2">
            <Printer size={15} /> Print or save this report
          </button>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[12px] font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900">{Number(value).toLocaleString('en-IN')}</p>
      {sub && <p className="mt-1.5 text-[12px] text-slate-500">{sub}</p>}
    </div>
  );
}

function RankList({ title, rows, unit }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  return (
    <div className={`${card} p-4`}>
      <p className="text-[15px] font-semibold text-slate-900">{title}</p>
      {rows.length === 0 ? <p className="mt-2 text-[13px] text-slate-500">Nothing yet in this period</p> : (
        <ul className="mt-3 space-y-2.5">
          {rows.map(r => (
            <li key={r.key}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="font-medium text-slate-800 truncate">{r.label}</span>
                <span className="text-slate-500 shrink-0">{r.count} {unit}</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden"><div className="h-full bg-kb-500 rounded-full" style={{ width: `${(r.count / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Plain SVG bars: no chart library, readable by screen readers through the summary and the table below
function BarChart({ series, metric, label }) {
  const W = 640, H = 190, PAD = { l: 28, r: 6, t: 8, b: 22 };
  const values = series.map(s => s[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const step = (W - PAD.l - PAD.r) / series.length;
  const bar = Math.max(2, step * 0.62);
  const ticks = useMemo(() => [0, Math.ceil(max / 2), max].filter((v, i, a) => a.indexOf(v) === i), [max]);
  const labelAt = (i) => i === 0 || i === series.length - 1 || i === Math.floor(series.length / 2);

  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${label} per day: ${total} in total over ${series.length} days`}>
        {ticks.map(v => {
          const y = PAD.t + (H - PAD.t - PAD.b) * (1 - v / max);
          return (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#64748B">{v}</text>
            </g>
          );
        })}
        {series.map((s, i) => {
          const h = (H - PAD.t - PAD.b) * (s[metric] / max);
          const x = PAD.l + i * step + (step - bar) / 2;
          return (
            <g key={s.date}>
              <rect x={x} y={H - PAD.b - h} width={bar} height={Math.max(h, s[metric] ? 2 : 0)} rx="3" fill="#FF6B0A">
                <title>{`${format(new Date(s.date + 'T12:00:00'), 'd MMM')}: ${s[metric]}`}</title>
              </rect>
              {labelAt(i) && <text x={x + bar / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#64748B">{format(new Date(s.date + 'T12:00:00'), 'd MMM')}</text>}
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-[12px] text-slate-500">{total.toLocaleString('en-IN')} {label.toLowerCase()} in this period</p>
    </div>
  );
}
