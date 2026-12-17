import { AlertTriangle, Clock, Flame, ShieldAlert } from 'lucide-react';
import type { UrgencyLevel } from '@/types/domain';
import { calculateUrgency } from '@/utils/urgency';

const URGENCY_META: Record<
  UrgencyLevel,
  { label: string; cls: string; Icon: typeof Clock }
> = {
  normal: {
    label: 'Normal (>3h)',
    cls: 'bg-emerald-50 text-[#166534] border-emerald-200',
    Icon: Clock,
  },
  priority: {
    label: 'Priority (1-3h)',
    cls: 'bg-amber-50 text-amber-800 border-amber-300',
    Icon: AlertTriangle,
  },
  urgent: {
    label: 'Urgent (<1h)',
    cls: 'bg-red-50 text-[#DC2626] border-red-300',
    Icon: Flame,
  },
  expired: {
    label: 'Expired',
    cls: 'bg-slate-200 text-slate-700 border-slate-300',
    Icon: ShieldAlert,
  },
};

export function UrgencyBadge({
  safeConsumeBy,
  urgencyOverride,
}: {
  safeConsumeBy?: string;
  urgencyOverride?: UrgencyLevel;
}) {
  const level = urgencyOverride ?? (safeConsumeBy ? calculateUrgency(safeConsumeBy) : 'normal');
  const meta = URGENCY_META[level];
  const Icon = meta.Icon;
  return (
    <span
      title="Operational prioritisation indicator only — not an independent food safety certification."
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.cls}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
}

