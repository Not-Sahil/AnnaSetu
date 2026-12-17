import { Award, HeartHandshake, Leaf, Lock, ShieldCheck, Trophy } from 'lucide-react';
import type { Achievement } from '@/types/domain';

const ICON_MAP: Record<string, typeof Award> = {
  Award,
  HeartHandshake,
  Leaf,
  Trophy,
  ShieldCheck,
};

export function AchievementBadge({
  achievement,
  unlocked,
}: {
  achievement: Achievement;
  unlocked: boolean;
}) {
  const Icon = ICON_MAP[achievement.icon] || Award;
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 transition-all ${
        unlocked
          ? 'border-[#22C55E]/40 bg-[#DCFCE7]/50 shadow-card'
          : 'border-slate-200 bg-slate-50/70 opacity-70'
      }`}
    >
      <div
        className={`rounded-xl p-2.5 ${
          unlocked ? 'bg-[#166534] text-white' : 'bg-slate-200 text-slate-500'
        }`}
      >
        {unlocked ? <Icon className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
      </div>
      <div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-[#1F2937]">{achievement.name}</p>
          {unlocked && (
            <span className="rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#14532D]">
              Earned
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[#64748B]">{achievement.description}</p>
      </div>
    </div>
  );
}

