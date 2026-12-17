import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, KeyRound, Layers, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { v2DataService } from '@/services/data/v2DataService';
import type { FoodListing } from '@/types/domain';
import type {
  SplitAllocationRecord,
  SplitAllocationRequest,
  SplitAllocationSummary,
} from '@/types/v2';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';

export function DonorAllocationPage() {
  const { listingId } = useParams<{ listingId: string }>();
  const { user } = useAuth();
  const [listing, setListing] = useState<FoodListing | null>(null);
  const [summary, setSummary] = useState<SplitAllocationSummary | null>(null);
  const [requests, setRequests] = useState<SplitAllocationRequest[]>([]);
  const [allocations, setAllocations] = useState<SplitAllocationRecord[]>([]);
  const [plan, setPlan] = useState<{
    solver_used: string;
    utilisation_percent: number;
    allocations: Array<{
      collector_id: string;
      organisation_name: string;
      allocated_quantity: number;
      unit: string;
      reasons: string[];
    }>;
  } | null>(null);
  const [lastApproval, setLastApproval] = useState<{ ref: string; code: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!listingId) return;
    setLoading(true);
    try {
      const [item, sum, reqs, allocs] = await Promise.all([
        dataService.getListingById(listingId),
        v2DataService.getSplitAllocationSummary(listingId),
        v2DataService.getSplitRequestsForListing(listingId),
        v2DataService.getSplitAllocationsForListing(listingId),
      ]);
      setListing(item);
      setSummary(sum);
      setRequests(reqs);
      setAllocations(allocs);
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleGeneratePlan = async () => {
    if (!listing || !summary) return;
    const result = await v2DataService.optimiseSplitPlan(listing, summary.remaining_quantity);
    setPlan(result);
    toast.success(`Allocation plan generated (${result.utilisation_percent}% utilisation).`);
  };

  const handleApprovePartial = async (reqId: string) => {
    if (!user) return;
    try {
      const res = await v2DataService.approvePartialCollection(reqId, user.id);
      setLastApproval({ ref: res.collection_reference, code: res.pickup_code });
      toast.success(`Partial allocation approved! Ref: ${res.collection_reference}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed');
    }
  };

  const allocatedQty = summary
    ? summary.reserved_quantity + summary.collected_quantity + summary.completed_quantity
    : 0;
  const pct = summary && summary.total_quantity > 0 ? Math.round((allocatedQty / summary.total_quantity) * 100) : 0;

  return (
    <DashboardLayout
      title="Smart Split Donation Allocation"
      subtitle="Distribute large surplus batches across multiple verified NGOs without overbooking."
      actions={
        listing && summary && summary.remaining_quantity > 0 ? (
          <button
            type="button"
            onClick={handleGeneratePlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
          >
            <Sparkles className="h-4 w-4" /> Generate Optimal Split Plan
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !listing || !summary ? (
        <ErrorState message="Listing not found." />
      ) : (
        <div className="space-y-6">
          {lastApproval && (
            <div className="rounded-2xl border border-[#22C55E] bg-[#DCFCE7] p-4 text-xs text-[#14532D]">
              <div className="flex items-center gap-2 font-extrabold">
                <KeyRound className="h-4 w-4" /> Partial Allocation Locked — {lastApproval.ref}
              </div>
              <p className="mt-1">One-Time Pickup Code: <strong>{lastApproval.code}</strong></p>
            </div>
          )}

          {/* Utilisation Bar */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#1F2937]">{listing.title}</h2>
                <p className="text-xs text-[#64748B]">
                  Total: {summary.total_quantity} {summary.unit} • Remaining:{' '}
                  <strong className="text-[#166534]">{summary.remaining_quantity} {summary.unit}</strong>
                </p>
              </div>
              <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-extrabold text-[#14532D]">
                Allocation Utilisation: {pct}%
              </span>
            </div>
            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[#22C55E] transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {plan && (
            <div className="rounded-2xl border border-[#22C55E]/40 bg-[#DCFCE7]/30 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                  <Layers className="h-4 w-4" /> Recommended Allocation Plan ({plan.utilisation_percent}%)
                </h3>
                <span className="text-[11px] font-semibold text-[#64748B]">{plan.solver_used}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {plan.allocations.map((a) => (
                  <div key={a.collector_id} className="rounded-xl border border-emerald-900/10 bg-white p-3.5 text-xs">
                    <p className="font-bold text-[#1F2937]">{a.organisation_name}</p>
                    <p className="mt-1 text-base font-extrabold text-[#166534]">
                      {a.allocated_quantity} {a.unit}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B]">{a.reasons[0]}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B]">
                Recommendation only — NGOs must submit partial requests and receive donor approval.
              </p>
            </div>
          )}

          {/* Partial Requests & Approved Allocations */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
              <h3 className="text-base font-bold text-[#1F2937]">Incoming Partial Requests ({requests.length})</h3>
              {requests.length === 0 ? (
                <EmptyState title="No partial requests yet" description="Collectors can claim quantities above the minimum threshold." />
              ) : (
                requests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-xs">
                    <div>
                      <p className="font-bold text-[#1F2937]">{req.collector_name}</p>
                      <p className="text-[#166534] font-semibold">
                        Requested: {req.requested_quantity} {req.unit} • Status: {req.status}
                      </p>
                    </div>
                    {req.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleApprovePartial(req.id)}
                        className="rounded-xl bg-[#166534] px-3.5 py-2 font-bold text-white"
                      >
                        Approve Split
                      </button>
                    )}
                  </div>
                ))
              )}
            </section>

            <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
              <h3 className="text-base font-bold text-[#1F2937]">Approved Allocations ({allocations.length})</h3>
              {allocations.length === 0 ? (
                <EmptyState title="No approved allocations yet" description="Approved partial reservations appear here with passport links." />
              ) : (
                allocations.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 bg-[#FAFAF5] p-4 text-xs flex items-center justify-between">
                    <div>
                      <p className="font-bold text-[#1F2937]">{a.collector_name} — {a.allocated_quantity} {a.unit}</p>
                      <p className="text-[#64748B]">Ref: {a.collection_reference} • Status: {a.status}</p>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-[#166534]" />
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

