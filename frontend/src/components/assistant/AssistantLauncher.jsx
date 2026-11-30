import { lazy, Suspense, useState } from 'react';
import { Sparkles, ChevronRight } from 'lucide-react';

const AssistantChat = lazy(() => import('./AssistantChat'));

// Entry points to the assistant. variant: "card" (home), "row" (top of the chat list), "pane" (desktop)
export default function AssistantLauncher({ variant = 'card', context = 'home' }) {
  const [open, setOpen] = useState(false);
  const chat = open && (
    <Suspense fallback={null}><AssistantChat context={context} onClose={() => setOpen(false)} /></Suspense>
  );

  if (variant === 'row') {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}
          className="w-full flex items-center gap-3 px-4 py-3.5 text-left bg-gradient-to-r from-orange-50 to-white active:bg-orange-50">
          <span className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shrink-0"><Sparkles size={20} /></span>
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="text-[15px] font-semibold text-slate-900">Kabutar Assistant</span>
              <span className="text-[10px] font-bold uppercase tracking-wide text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded">AI</span>
            </span>
            <span className="block text-[14px] text-slate-500 truncate mt-0.5">Ask anything about trips, parcels and codes</span>
          </span>
          <ChevronRight size={18} className="text-slate-300 shrink-0" />
        </button>
        {chat}
      </>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-white border border-orange-100 shadow-[0_6px_20px_-12px_rgba(234,88,12,0.45)] text-left active:bg-orange-50/60">
        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shrink-0"><Sparkles size={18} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14.5px] font-semibold text-slate-900">Ask Kabutar Assistant</span>
          <span className="block text-[12.5px] text-slate-500 truncate">“Anyone going Delhi to Patna this week?”</span>
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wide text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded shrink-0">AI</span>
      </button>
      {chat}
    </>
  );
}
