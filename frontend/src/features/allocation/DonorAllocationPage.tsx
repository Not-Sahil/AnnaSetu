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
            className="btn-primary text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" /> Generate Optimal Split Plan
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
            <div className="rounded-lg border border-[#214E36]/30 bg-[#E8EEE5] p-4 text-xs text-[#202822]">
              <div className="flex items-center gap-2 font-semibold text-[#214E36] tabular-nums">
                <KeyRound className="h-4 w-4" /> Partial allocation locked — {lastApproval.ref}
              </div>
              <p className="mt-1 text-[#647067]">
                One-time pickup code:{' '}
                <strong className="font-mono text-sm font-semibold tabular-nums text-[#202822]">
                  {lastApproval.code}
                </strong>
              </p>
            </div>
          )}

          {/* Utilisation Bar */}
          <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#202822]">{listing.title}</h2>
                <p className="text-xs text-[#647067] tabular-nums">
                  Total: {summary.total_quantity} {summary.unit} · Remaining:{' '}
                  <strong className="font-semibold text-[#214E36]">
                    {summary.remaining_quantity} {summary.unit}
                  </strong>
                </p>
              </div>
              <span className="rounded-md bg-[#E8EEE5] px-2.5 py-1 text-xs font-medium tabular-nums text-[#214E36]">
                Allocation Utilisation: {pct}%
              </span>
            </div>
            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEE5]">
              <div
                className="h-full rounded-full bg-[#214E36] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {plan && (
            <div className="space-y-3 rounded-lg border border-[#214E36]/25 bg-[#E8EEE5]/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#202822] tabular-nums">
                  <Layers className="h-4 w-4 text-[#214E36]" /> Recommended Allocation Plan (
                  {plan.utilisation_percent}%)
                </h3>
                <span className="text-[11px] font-medium text-[#647067]">{plan.solver_used}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {plan.allocations.map((a) => (
                  <div
                    key={a.collector_id}
                    className="rounded-lg border border-[#DFE5DE] bg-white p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[#202822]">{a.organisation_name}</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-[#214E36]">
                      {a.allocated_quantity} {a.unit}
                    </p>
                    <p className="mt-1 text-[11px] text-[#647067]">{a.reasons[0]}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#647067]">
                Recommendation only — NGOs must submit partial requests and receive donor approval.
              </p>
            </div>
          )}

          {/* Partial Requests & Approved Allocations */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
              <div className="border-b border-[#DFE5DE] px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#202822] tabular-nums">
                  Incoming Partial Requests ({requests.length})
                </h3>
              </div>
              {requests.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No partial requests yet"
                    description="Collectors can claim quantities above the minimum threshold."
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#DFE5DE]">
                  {requests.map((req) => (
                    <div key={req.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                      <div>
                        <p className="font-semibold text-[#202822]">{req.collector_name}</p>
                        <p className="mt-0.5 font-medium tabular-nums text-[#647067]">
                          Requested: {req.requested_quantity} {req.unit} · Status:{' '}
                          <span className="capitalize text-[#202822]">{req.status}</span>
                        </p>
                      </div>
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleApprovePartial(req.id)}
                          className="btn-primary text-xs"
                        >
                          Approve Split
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
              <div className="border-b border-[#DFE5DE] px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#202822] tabular-nums">
                  Approved Allocations ({allocations.length})
                </h3>
              </div>
              {allocations.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No approved allocations yet"
                    description="Approved partial reservations appear here with passport links."
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#DFE5DE]">
                  {allocations.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between p-4 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#202822] tabular-nums">
                          {a.collector_name} — {a.allocated_quantity} {a.unit}
                        </p>
                        <p className="mt-0.5 tabular-nums text-[#647067]">
                          Ref: <span className="font-mono">{a.collection_reference}</span> · Status:{' '}
                          <span className="capitalize">{a.status}</span>
                        </p>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-[#214E36]" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

