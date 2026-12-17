import { useEffect, useState } from 'react';
import { Award, Download, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { ImpactSummary } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';

export function CsrDashboardPage() {
  const { profile } = useAuth();
  const [summary, setSummary] = useState<ImpactSummary | null>(null);

  useEffect(() => {
    dataService.getImpactSummary(0).then(setSummary);
  }, []);

  const handleDownloadCert = () => {
    const cert = {
      organisation: profile?.organisation_name || 'AnnaSetu Corporate Partner',
      certificate_id: `CSR-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`,
      verified_food_rescued_kg: summary?.total_food_rescued_kg ?? 0,
      actual_meals_served: summary?.actual_meals_redistributed ?? 0,
      illustrative_co2e_avoided_kg: summary?.illustrative_co2e_avoided_kg ?? 0,
      disclaimer:
        'Generated from recorded confirmed activity. Does not constitute tax, regulatory, or carbon credit certification.',
    };
    const blob = new Blob([JSON.stringify(cert, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AnnaSetu-Contribution-Summary.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      title="Corporate CSR & Contribution Portal"
      subtitle="Verified contribution summaries and downloadable impact certificates."
      actions={
        <button
          type="button"
          onClick={handleDownloadCert}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
        >
          <Download className="h-4 w-4" /> Download Contribution Summary
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Verified Food Rescued" value={`${summary?.total_food_rescued_kg ?? 0} kg`} icon={ShieldCheck} />
          <StatCard label="Actual Meals Served" value={summary?.actual_meals_redistributed ?? 0} icon={Award} />
          <StatCard label="Completed Rescues" value={summary?.completed_donations_count ?? 0} icon={Award} />
        </div>

        <div className="rounded-3xl border border-[#22C55E]/30 bg-white p-8 shadow-elevated">
          <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">
            Verified Community Contribution Card
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-[#1F2937]">
            {profile?.organisation_name || 'AnnaSetu Community Partner'}
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Contributed to {summary?.completed_donations_count ?? 0} verified surplus food rescues (
            {summary?.total_food_rescued_kg ?? 0} kg, {summary?.actual_meals_redistributed ?? 0}{' '}
            actual meals served).
          </p>
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] text-[#64748B]">
            <strong>Disclosure:</strong> Generated strictly from confirmed platform activity. Does not
            represent tax deductions, carbon credits, or statutory CSR compliance certification.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}

