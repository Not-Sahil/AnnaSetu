import { useEffect, useState } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { Achievement, LeaderboardEntry } from '@/types/domain';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { AchievementBadge } from '@/components/achievements/AchievementBadge';

export function LeaderboardPage() {
  const { user, profile } = useAuth();
  const [roleTab, setRoleTab] = useState<'donor' | 'collector'>('donor');
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'all_time'>('all_time');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [achievements, setAchievements] = useState<{ all: Achievement[]; unlockedIds: Set<string> }>({
    all: [],
    unlockedIds: new Set(),
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      dataService.getLeaderboard(roleTab, period),
      user
        ? dataService.getUserAchievements(user.id)
        : Promise.resolve({ all: [], unlockedIds: new Set<string>() }),
    ])
      .then(([lb, ach]) => {
        setEntries(lb);
        setAchievements(ach);
      })
      .finally(() => setLoading(false));
  }, [roleTab, period, user]);

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFE5DE] bg-white p-3.5">
        <div className="flex gap-1.5 rounded-md bg-[#F7F7F2] p-1 border border-[#DFE5DE]">
          {(['donor', 'collector'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleTab(r)}
              className={`rounded px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                roleTab === r
                  ? 'bg-[#214E36] text-white'
                  : 'text-[#647067] hover:text-[#202822]'
              }`}
            >
              {r === 'donor' ? 'Top Donors' : 'Top Collectors'}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          {[
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'all_time', label: 'All Time' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id as typeof period)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                period === p.id
                  ? 'bg-[#E8EEE5] text-[#214E36]'
                  : 'text-[#647067] hover:bg-[#F7F7F2]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : entries.length === 0 ? (
        <EmptyState
          title="No verified contributions in this period"
          description="Leaderboard rankings update exclusively from completed food redistributions."
          icon={Trophy}
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {entries.slice(0, 3).map((e, index) => (
              <div
                key={e.user_id}
                className={`rounded-lg border bg-white p-5 ${
                  index === 0 ? 'border-[#214E36]' : 'border-[#DFE5DE]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium tabular-nums ${
                      index === 0
                        ? 'bg-[#214E36] text-white'
                        : 'bg-[#E8EEE5] text-[#214E36]'
                    }`}
                  >
                    <Medal className="h-3.5 w-3.5" /> Rank #{index + 1}
                  </span>
                  <span className="text-xs text-[#647067]">{e.city}</span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[#202822]">{e.organisation_name}</h3>
                <p className="text-xs text-[#647067]">{e.organisation_type}</p>
                <div className="mt-4 flex justify-between border-t border-[#DFE5DE] pt-3 text-xs font-medium tabular-nums">
                  <span className="text-[#214E36]">{e.total_kg_rescued} kg rescued</span>
                  <span className="text-[#647067]">{e.completed_donations} deliveries</span>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#DFE5DE] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DFE5DE] bg-[#F7F7F2] text-[11px] font-medium uppercase tracking-wider text-[#647067]">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Organisation</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Verified kg Rescued</th>
                  <th className="px-4 py-3 text-right">Actual Meals Served</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE5DE] tabular-nums">
                {entries.map((entry, idx) => (
                  <tr key={entry.user_id} className="hover:bg-[#F7F7F2]/60">
                    <td className="px-4 py-3 font-semibold text-[#214E36]">#{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-[#202822]">
                      {entry.organisation_name}
                    </td>
                    <td className="px-4 py-3 text-[#647067]">{entry.organisation_type}</td>
                    <td className="px-4 py-3 text-right font-medium text-[#202822]">
                      {entry.completed_donations}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#214E36]">
                      {entry.total_kg_rescued} kg
                    </td>
                    <td className="px-4 py-3 text-right text-[#202822]">
                      {entry.actual_meals_served}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {user && achievements.all.length > 0 && (
        <section className="rounded-lg border border-[#DFE5DE] bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#202822]">
            <Award className="h-4 w-4 text-[#214E36]" /> Your Sustainability Achievements
          </h2>
          <p className="mt-1 text-xs text-[#647067]">
            Unlocked automatically from verified completed donations — never for merely posting listings.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.all.map((ach) => (
              <AchievementBadge
                key={ach.id}
                achievement={ach}
                unlocked={achievements.unlockedIds.has(ach.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );

  if (profile) {
    return (
      <DashboardLayout
        title="Sustainability Leaderboard"
        subtitle="Rankings based strictly on verified completed food rescues."
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F2]">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="mb-1.5 text-2xl font-semibold tracking-tight text-[#202822] sm:text-3xl">
          Sustainability Leaderboard
        </h1>
        <p className="mb-6 text-sm text-[#647067]">
          Recognising donors and NGOs with verified completed redistributions.
        </p>
        {content}
      </main>
      <Footer />
    </div>
  );
}
