// "Show more results" under a paged search list
export default function ShowMore({ onClick, loading }) {
  return (
    <button type="button" onClick={onClick} disabled={loading}
      className="w-full h-11 mt-3 rounded-xl border border-slate-200 bg-white text-[14px] font-semibold text-slate-700 active:bg-slate-50 hover:bg-slate-50 disabled:opacity-60">
      {loading ? 'Loading…' : 'Show more results'}
    </button>
  );
}
