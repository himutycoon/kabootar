import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { Sparkles, Check, Trash2, ThumbsDown } from 'lucide-react';
import api from '../../lib/api';

const FILTERS = [['unanswered', 'Not answered'], ['unhelpful', 'Marked unhelpful'], ['all', 'All questions']];
const inputCls = 'w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-kb-500';

// What people ask the in-app assistant, and the answers the team has taught it
export default function AdminAssistant() {
  const [filter, setFilter] = useState('unanswered');
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [teaching, setTeaching] = useState(null); // { questionId, title, keywords, content }

  const load = useCallback(() => {
    api.get('/assistant/admin/questions', { params: { filter } }).then(r => setData(r.data)).catch(() => toast.error('Could not load questions'));
    api.get('/assistant/admin/answers').then(r => setAnswers(r.data.answers || [])).catch(() => {});
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const resolve = async (id) => {
    await api.patch(`/assistant/admin/questions/${id}/resolve`).catch(() => {});
    setData(d => ({ ...d, questions: d.questions.filter(q => q._id !== id) }));
  };
  const save = async () => {
    try {
      await api.post('/assistant/admin/answers', teaching);
      toast.success('The assistant will use this answer');
      setTeaching(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not save'); }
  };
  const remove = async (id) => {
    if (!confirm('Delete this taught answer?')) return;
    await api.delete(`/assistant/admin/answers/${id}`).catch(() => {});
    setAnswers(a => a.filter(x => x._id !== id));
  };

  const s = data?.stats;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2"><Sparkles size={20} className="text-kb-600" /> Assistant</h1>
        <p className="text-sm text-slate-500 mt-1">Questions people asked the in-app assistant. Teach it the ones it could not answer.</p>
      </div>

      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[['Questions, 7 days', s.last7Days], ['Not answered', s.unanswered], ['Marked unhelpful', s.unhelpful], ['AI answers, 7 days', s.aiEnabled ? s.aiLast7Days : 'AI off']].map(([label, v]) => (
            <div key={label} className="bg-white border border-slate-200 rounded-xl px-4 py-3">
              <p className="text-xl font-semibold text-slate-900">{v}</p>
              <p className="text-xs text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      )}
      {s && !s.aiEnabled && (
        <p className="text-[13px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          AI replies are off, so only written answers and route searches are used. Set ANTHROPIC_API_KEY on the server to turn them on.
        </p>
      )}

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setFilter(k)}
            className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border ${filter === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>{label}</button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
        {!data ? <p className="px-5 py-4 text-sm text-slate-500">Loading…</p>
          : data.questions.length === 0 ? <p className="px-5 py-4 text-sm text-slate-500">Nothing here.</p>
          : data.questions.map(q => (
            <div key={q._id} className="px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                  <p className="text-[13px] text-slate-500 mt-1 line-clamp-3">{q.reply}</p>
                  <p className="text-[11.5px] text-slate-400 mt-1.5">
                    {q.userId?.name || 'Guest'} · {q.source || 'unknown'} · {formatDistanceToNow(new Date(q.createdAt), { addSuffix: true })}
                    {q.helpful === false && <span className="inline-flex items-center gap-1 ml-2 text-red-600"><ThumbsDown size={11} /> unhelpful</span>}
                  </p>
                </div>
                {!q.resolved && (
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => setTeaching({ questionId: q._id, title: q.question.slice(0, 100), keywords: '', content: '' })}
                      className="h-8 px-3 rounded-lg bg-kb-500 hover:bg-kb-600 text-white text-[12.5px] font-semibold">Teach answer</button>
                    <button type="button" onClick={() => resolve(q._id)} title="Mark done" aria-label="Mark done"
                      className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center justify-center"><Check size={15} /></button>
                  </div>
                )}
              </div>
              {teaching?.questionId === q._id && (
                <div className="mt-3 space-y-2 bg-slate-50 rounded-xl p-3">
                  <input className={inputCls} placeholder="Topic, e.g. Sending medicines" value={teaching.title} onChange={e => setTeaching(t => ({ ...t, title: e.target.value }))} />
                  <input className={inputCls} placeholder="Keywords, comma separated: medicine, tablets, pharmacy" value={teaching.keywords} onChange={e => setTeaching(t => ({ ...t, keywords: e.target.value }))} />
                  <textarea className={`${inputCls} h-24 py-2 resize-none`} placeholder="The answer the assistant should give" value={teaching.content} onChange={e => setTeaching(t => ({ ...t, content: e.target.value.slice(0, 1500) }))} />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setTeaching(null)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700">Cancel</button>
                    <button type="button" onClick={save} className="h-9 px-4 rounded-lg bg-kb-500 hover:bg-kb-600 text-white text-sm font-semibold">Save answer</button>
                  </div>
                </div>
              )}
            </div>
          ))}
      </div>

      <section>
        <h2 className="text-[15px] font-semibold text-slate-900 mb-2">Taught answers · {answers.length}</h2>
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {answers.length === 0 ? <p className="px-5 py-4 text-sm text-slate-500">None yet. Answers you teach appear here and are used straight away.</p>
            : answers.map(a => (
              <div key={a._id} className="px-5 py-3.5 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="text-[13px] text-slate-600 mt-0.5">{a.content}</p>
                  {a.keywords?.length > 0 && <p className="text-[11.5px] text-slate-400 mt-1">{a.keywords.join(', ')}</p>}
                </div>
                <button type="button" onClick={() => remove(a._id)} aria-label="Delete answer" className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"><Trash2 size={15} /></button>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
