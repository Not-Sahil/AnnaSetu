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

const CHART_COLORS = ['#214E36', '#4D7C5F', '#84A98C', '#B45309', '#647067', '#B42318'];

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFE5DE] bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-[#202822]">Verified Redistribution Impact</p>
          <p className="text-xs text-[#647067]">
            Counts only confirmed completed donations. Pending, reserved, and cancelled items are excluded.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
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
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                days === opt.val
                  ? 'bg-[#214E36] text-white'
                  : 'border border-[#DFE5DE] bg-[#F7F7F2] text-[#202822] hover:bg-[#E8EEE5]'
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
            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Food Rescued Over Time (kg)</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5DE" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#647067' }} axisLine={{ stroke: '#DFE5DE' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="kg" stroke="#214E36" fill="#E8EEE5" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Completed Donations &amp; CO₂e Trend</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5DE" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#647067' }} axisLine={{ stroke: '#DFE5DE' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="meals" name="Actual Meals" stroke="#214E36" strokeWidth={2} />
                    <Line type="monotone" dataKey="co2e" name="Illustrative CO₂e (kg)" stroke="#6B9078" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Food Category Distribution</h3>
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

            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Listing Status Distribution</h3>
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

            <div className="lg:col-span-2 rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Donor Contribution (Verified kg)</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={donorData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5DE" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" width={160} tick={{ fontSize: 11, fill: '#202822' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="kg" fill="#214E36" radius={[0, 4, 4, 0]} />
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
    <div className="min-h-screen overflow-x-hidden bg-[#F7F7F2]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-[#202822] sm:text-3xl">
            Environmental &amp; Social Impact Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#647067]">
            Transparent metrics computed exclusively from confirmed food redistributions.
          </p>
        </div>
        {content}
      </main>
      <Footer />
    </div>
  );
}

