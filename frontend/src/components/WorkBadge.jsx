import { Briefcase, GraduationCap } from 'lucide-react';

import { workLabel } from '../lib/workLabel';

// "Works at Infosys" / "Studies at IIT Delhi": shown when someone verified a work or college email
export default function WorkBadge({ work, full = false, className = '' }) {
  if (!work?.org) return null;
  const Icon = work.kind === 'education' ? GraduationCap : Briefcase;
  return (
    <span title={`${workLabel(work)} (verified email)`}
      className={`inline-flex items-center gap-1 min-w-0 max-w-full px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-semibold ${className}`}>
      <Icon size={11} className="shrink-0" />
      <span className="truncate">{full ? workLabel(work) : work.org}</span>
    </span>
  );
}
