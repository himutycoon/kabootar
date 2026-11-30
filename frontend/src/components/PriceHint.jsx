import { Sparkles } from 'lucide-react';
import { suggestionBasis } from '../hooks/usePriceSuggestion';

// "Most people pay ₹250-350" with a one-tap way to use the typical price
export default function PriceHint({ suggestion, onUse, current }) {
  if (!suggestion) return null;
  const { low, high, typical } = suggestion;
  const using = Number(current) === typical;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-orange-50 border border-orange-100 px-3.5 py-3">
      <Sparkles size={18} className="text-orange-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-slate-900">Fair price: ₹{low}{high > low ? `–${high}` : ''}</p>
        <p className="text-[12px] text-slate-500 truncate">{suggestionBasis(suggestion)}</p>
      </div>
      <button type="button" onClick={() => onUse(typical)} disabled={using}
        className="shrink-0 h-9 px-3 rounded-lg bg-white border border-orange-200 text-[13px] font-semibold text-orange-600 disabled:opacity-60">
        {using ? 'Applied' : `Use ₹${typical}`}
      </button>
    </div>
  );
}
