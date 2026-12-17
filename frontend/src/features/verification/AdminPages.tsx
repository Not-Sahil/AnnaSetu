import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, FileText, ShieldCheck, Users, XCircle } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/services/supabase/client';
import { loadMockState, saveMockState } from '@/services/data/mockSandbox';
import type { Profile } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';
import { VerificationBadge } from '@/components/common/StatusBadge';

export function AdminPortalPage({ section = 'dashboard' }: { section?: string }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
        setProfiles(data || []);
      } else {
        setProfiles(loadMockState().profiles);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDecision = async (targetId: string, status: 'verified' | 'rejected') => {
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.rpc('admin_set_verification_status', {
          p_target_user_id: targetId,
          p_status: status,
          p_notes: `Admin review decision: ${status}`,
        });
        if (error) throw new Error(error.message);
      } else {
        const state = loadMockState();
        const p = state.profiles.find((x) => x.id === targetId);
        if (p) {
          p.verification_status = status;
          saveMockState(state);
        }
      }
      toast.success(`Partner marked as ${status}.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Admin action failed');
    }
  };

  const pendingCount = profiles.filter((p) => p.verification_status !== 'verified').length;

  return (
    <DashboardLayout
      title={`Admin & Verification Portal (${section})`}
      subtitle="Review partner credentials, verification status, reports, and audit logs."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total Registered Partners" value={profiles.length} icon={Users} />
          <StatCard label="Pending Verification" value={pendingCount} icon={ShieldCheck} accent="amber" />
          <StatCard
            label="Verified Organisations"
            value={profiles.filter((p) => p.verification_status === 'verified').length}
            icon={FileText}
          />
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
          <h2 className="text-base font-bold text-[#1F2937]">Organisation Verification Queue</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Document uploads do not constitute regulatory approval. Decisions are logged in audit trails.
          </p>
          {loading ? (
            <p className="mt-4 text-xs text-[#64748B]">Loading partners...</p>
          ) : (
            <div className="mt-4 space-y-3">
              {profiles.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#1F2937]">{p.organisation_name}</span>
                      <VerificationBadge status={p.verification_status} />
                    </div>
                    <p className="mt-1 text-[#64748B]">
                      Role: <strong className="capitalize">{p.role}</strong> • {p.organisation_type} • {p.city}
                      {p.registration_details ? ` • Reg: ${p.registration_details}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision(p.id, 'verified')}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#166534] px-3 py-1.5 font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(p.id, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 font-bold text-[#DC2626]"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

