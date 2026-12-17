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
      className={`flex items-start gap-3 rounded-lg border p-3.5 ${
        unlocked
          ? 'border-[#C8D7C4] bg-[#E8EEE5]/50'
          : 'border-[#DFE5DE] bg-[#F7F7F2]/60 opacity-75'
      }`}
    >
      <div
        className={`rounded-md p-2 ${
          unlocked ? 'bg-[#214E36] text-white' : 'bg-[#DFE5DE] text-[#647067]'
        }`}
      >
        {unlocked ? <Icon className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
      </div>
      <div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[#202822]">{achievement.name}</p>
          {unlocked && (
            <span className="rounded-md bg-[#E8EEE5] px-1.5 py-0.5 text-[10px] font-medium text-[#214E36]">
              Earned
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[#647067]">{achievement.description}</p>
      </div>
    </div>
  );
}
