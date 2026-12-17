import { AlertTriangle, Clock, Flame, ShieldAlert } from 'lucide-react';
import type { UrgencyLevel } from '@/types/domain';
import { calculateUrgency } from '@/utils/urgency';

const URGENCY_META: Record<
  UrgencyLevel,
  { label: string; cls: string; Icon: typeof Clock }
> = {
  normal: {
    label: 'Normal (>3h)',
    cls: 'bg-[#E8EEE5] text-[#214E36] border-[#C8D7C4]',
    Icon: Clock,
  },
  priority: {
    label: 'Priority (1–3h)',
    cls: 'bg-[#FEF3C7] text-[#B45309] border-[#F3D79A]',
    Icon: AlertTriangle,
  },
  urgent: {
    label: 'Urgent (<1h)',
    cls: 'bg-[#FEE4E2] text-[#B42318] border-[#F5C6C2]',
    Icon: Flame,
  },
  expired: {
    label: 'Expired',
    cls: 'bg-[#F7F7F2] text-[#647067] border-[#DFE5DE]',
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
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium tabular-nums ${meta.cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta.label}
    </span>
  );
}
