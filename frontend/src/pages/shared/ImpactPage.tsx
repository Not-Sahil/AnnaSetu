import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Leaf, Scale, TrendingUp, Users, Utensils } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { ImpactSummary } from '@/types/domain';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';
import { LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { ImpactCalculator } from '@/components/charts/ImpactCalculator';
import { CATEGORY_LABELS, STATUS_LABELS } from '@/utils/urgency';

const CHART_COLORS = ['#166534', '#22C55E', '#14532D', '#F59E0B', '#64748B', '#DC2626'];

export function ImpactPage() {
  const { profile } = useAuth();
  const [days, setDays] = useState<number>(0);
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [charts, setCharts] = useState<{
    time_series: Array<{ date: string; kg: number; meals: number; co2e: number; count: number }>;
    category_distribution: Array<{ category: string; kg: number; count: number }>;
    status_distribution: Array<{ status: string; count: number }>;
    donor_contributions: Array<{ name: string; kg: number; donations: number }>;
  }>({
    time_series: [],
    category_distribution: [],
    status_distribution: [],
    donor_contributions: [],
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, pubCharts] = await Promise.all([
        dataService.getImpactSummary(days),
        dataService.getPublicImpactCharts(days),
      ]);
      setSummary(sum);
      setCharts(pubCharts);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
    const onMock = () => load();
    window.addEventListener('annasetu:mock-change', onMock);
    return () => window.removeEventListener('annasetu:mock-change', onMock);
  }, [load]);

  const timeSeries = charts.time_series;
  const categoryData = charts.category_distribution.map((c) => ({
    name: CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] || c.category,
    value: c.kg > 0 ? c.kg : c.count,
  }));
  const statusData = charts.status_distribution.map((s) => ({
    name: STATUS_LABELS[s.status as keyof typeof STATUS_LABELS] || s.status,
    value: s.count,
  }));
  const donorData = charts.donor_contributions.map((d) => ({
    name: d.name,
    kg: d.kg,
  }));

  const content = (
    <div className="space-y-6">
      {/* Range Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card">
        <div>
          <p className="text-sm font-bold text-[#1F2937]">Verified Redistribution Impact</p>
          <p className="text-xs text-[#64748B]">
            Counts only confirmed completed donations. Pending, reserved, and cancelled items are excluded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Last 7 days', val: 7 },
            { label: 'Last 30 days', val: 30 },
            { label: 'Last 90 days', val: 90 },
            { label: 'All time', val: 0 },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => setDays(opt.val)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                days === opt.val
                  ? 'bg-[#166534] text-white'
                  : 'border border-slate-200 bg-[#FAFAF5] text-[#1F2937] hover:bg-[#DCFCE7]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Food Rescued"
              value={`${summary?.total_food_rescued_kg ?? 0} kg`}
              subtext={`${summary?.completed_donations_count ?? 0} completed donations`}
              icon={Scale}
            />
            <StatCard
              label="Actual Meals Served"
              value={summary?.actual_meals_redistributed ?? 0}
              subtext={`Est. potential meals: ${summary?.estimated_potential_meals ?? 0}`}
              icon={Utensils}
            />
            <StatCard
              label="Illustrative CO₂e Avoided"
              value={`${summary?.illustrative_co2e_avoided_kg ?? 0} kg`}
              subtext="Illustrative factor: 2.5 kg CO₂e/kg"
              icon={Leaf}
            />
            <StatCard
              label="Completion Rate"
              value={`${summary?.completion_rate_percent ?? 0}%`}
              subtext={`${summary?.active_donors ?? 0} donors • ${summary?.active_collectors ?? 0} collectors`}
              icon={CheckCircle2}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Active Verified Donors" value={summary?.active_donors ?? 0} icon={Users} />
            <StatCard label="Active Verified Collectors" value={summary?.active_collectors ?? 0} icon={Users} />
            <StatCard
              label="Expired / Uncollected"
              value={summary?.expired_listings_count ?? 0}
              icon={TrendingUp}
              accent="amber"
            />
          </div>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Food Rescued Over Time (kg)</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="kg" stroke="#166534" fill="#DCFCE7" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Completed Donations &amp; CO₂e Trend</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="meals" name="Actual Meals" stroke="#166534" strokeWidth={2} />
                    <Line type="monotone" dataKey="co2e" name="Illustrative CO₂e (kg)" stroke="#22C55E" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Food Category Distribution</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} label>
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Listing Status Distribution</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={85} label>
                      {statusData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Donor Contribution (Verified kg)</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={donorData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" width={160} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="kg" fill="#166534" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Interactive Environmental Impact Calculator */}
          <ImpactCalculator />
        </>
      )}
    </div>
  );

  if (profile) {
    return (
      <DashboardLayout
        title="Environmental & Social Impact Dashboard"
        subtitle="Verified surplus food recovery metrics and interactive impact simulator."
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold text-[#14532D]">
            Environmental &amp; Social Impact Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Transparent metrics computed exclusively from confirmed food redistributions.
          </p>
        </div>
        {content}
      </main>
      <Footer />
    </div>
  );
}

