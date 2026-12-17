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
    green: 'bg-[#DCFCE7] text-[#166534]',
    amber: 'bg-amber-100 text-amber-700',
    red: 'bg-red-100 text-[#DC2626]',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">{label}</p>
          <p
            data-testid={`stat-value-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            className="mt-2 text-2xl font-bold tracking-tight text-[#1F2937]"
          >
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-[#64748B]">{subtext}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${accentMap[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

