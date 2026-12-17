import type { LucideIcon } from 'lucide-react';

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'green',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  accent?: 'green' | 'amber' | 'red' | 'slate';
}) {
  const accentMap = {
    green: 'bg-[#E8EEE5] text-[#214E36]',
    amber: 'bg-[#FEF3C7] text-[#B45309]',
    red: 'bg-[#FEE4E2] text-[#B42318]',
    slate: 'bg-[#F7F7F2] text-[#647067]',
  };

  return (
    <div className="rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#647067]">{label}</p>
          <p
            data-testid={`stat-value-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            className="mt-1.5 text-[26px] font-semibold leading-tight tracking-tight text-[#202822] tabular-nums"
          >
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-[#647067]">{subtext}</p>}
        </div>
        <div className={`shrink-0 rounded-md p-2 ${accentMap[accent]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
