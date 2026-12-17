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
      user ? dataService.getUserAchievements(user.id) : Promise.resolve({ all: [], unlockedIds: new Set<string>() }),
    ])
      .then(([lb, ach]) => {
        setEntries(lb);
        setAchievements(ach);
      })
      .finally(() => setLoading(false));
  }, [roleTab, period, user]);

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card">
        <div className="flex gap-2">
          {(['donor', 'collector'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleTab(r)}
              className={`rounded-xl px-4 py-2 text-xs font-bold capitalize ${
                roleTab === r ? 'bg-[#166534] text-white' : 'bg-[#FAFAF5] text-[#64748B]'
              }`}
            >
              {r === 'donor' ? 'Top Donors' : 'Top Collectors'}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {[
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'all_time', label: 'All Time' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id as typeof period)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                period === p.id ? 'bg-[#DCFCE7] text-[#14532D]' : 'text-[#64748B] hover:bg-slate-50'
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
          {/* Top 3 Podium */}
          <div className="grid gap-4 md:grid-cols-3">
            {entries.slice(0, 3).map((e, index) => (
              <div
                key={e.user_id}
                className={`rounded-2xl border p-5 shadow-card ${
                  index === 0 ? 'border-[#22C55E] bg-[#DCFCE7]/40' : 'border-emerald-900/10 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#166534] px-2.5 py-1 text-xs font-bold text-white">
                    <Medal className="h-3.5 w-3.5" /> Rank #{index + 1}
                  </span>
                  <span className="text-xs font-semibold text-[#64748B]">{e.city}</span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#1F2937]">{e.organisation_name}</h3>
                <p className="text-xs text-[#64748B]">{e.organisation_type}</p>
                <div className="mt-4 flex justify-between border-t border-slate-100 pt-3 text-xs font-bold">
                  <span className="text-[#166534]">{e.total_kg_rescued} kg rescued</span>
                  <span>{e.completed_donations} deliveries</span>
                </div>
              </div>
            ))}
          </div>

          {/* Full Table */}
          <div className="overflow-x-auto rounded-2xl border border-emerald-900/10 bg-white shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-[#FAFAF5] text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 font-bold">Rank</th>
                  <th className="px-4 py-3 font-bold">Organisation</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold">Completed</th>
                  <th className="px-4 py-3 font-bold">Verified kg Rescued</th>
                  <th className="px-4 py-3 font-bold">Actual Meals Served</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry, idx) => (
                  <tr key={entry.user_id}>
                    <td className="px-4 py-3 font-extrabold text-[#166534]">#{idx + 1}</td>
                    <td className="px-4 py-3 font-bold text-[#1F2937]">{entry.organisation_name}</td>
                    <td className="px-4 py-3 text-[#64748B]">{entry.organisation_type}</td>
                    <td className="px-4 py-3 font-semibold">{entry.completed_donations}</td>
                    <td className="px-4 py-3 font-bold text-[#14532D]">{entry.total_kg_rescued} kg</td>
                    <td className="px-4 py-3">{entry.actual_meals_served}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {user && achievements.all.length > 0 && (
        <section className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
            <Award className="h-5 w-5 text-[#166534]" /> Your Sustainability Achievements
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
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
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="mb-2 text-3xl font-extrabold text-[#14532D]">Sustainability Leaderboard</h1>
        <p className="mb-6 text-sm text-[#64748B]">
          Recognising donors and NGOs with verified completed redistributions.
        </p>
        {content}
      </main>
      <Footer />
    </div>
  );
}

