import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { calculateUrgency, formatRemainingTime } from '@/utils/urgency';

/**
 * Shared live countdown component that ticks locally without network calls.
 */
export function ExpiryCountdown({
  safeConsumeBy,
  className = '',
}: {
  safeConsumeBy: string;
  className?: string;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const urgency = calculateUrgency(safeConsumeBy, nowMs);
    const intervalMs = urgency === 'urgent' ? 1000 : 30000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [safeConsumeBy, nowMs]);

  const urgency = calculateUrgency(safeConsumeBy, nowMs);
  const text = formatRemainingTime(safeConsumeBy, nowMs);
  const color =
    urgency === 'expired'
      ? 'text-slate-500'
      : urgency === 'urgent'
        ? 'text-[#DC2626] font-bold'
        : urgency === 'priority'
          ? 'text-amber-700 font-semibold'
          : 'text-[#166534] font-medium';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${color} ${className}`}>
      <Timer className="h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </span>
  );
}

