import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, KeyRound, PackageCheck, XCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectionRecord, CollectionRequest } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { formatLocalDateTime } from '@/utils/urgency';

export function CollectorRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [redistWeights, setRedistWeights] = useState<Record<string, string>>({});
  const [mealsServed, setMealsServed] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [reqs, cols] = await Promise.all([
        dataService.getCollectorRequests(user.id),
        dataService.getCollectionsForUser(user.id),
      ]);
      setRequests(reqs);
      setCollections(cols);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirmPickup = async (col: CollectionRecord, reject = false) => {
    if (!user) return;
    try {
      await dataService.confirmPickup({
        collectionId: col.id,
        actorId: user.id,
        pickupCode: pickupCodes[col.id],
        actualQuantity: col.listing?.quantity,
        actualWeightKg: col.listing?.weight_kg ?? undefined,
        conditionNotes: notes[col.id] || (reject ? 'Rejected at physical inspection' : 'Condition verified'),
        rejectAtPickup: reject,
      });
      toast.success(reject ? 'Pickup rejected during inspection.' : 'Pickup confirmed!');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Pickup confirmation failed');
    }
  };

  const handleConfirmRedistribution = async (col: CollectionRecord) => {
    if (!user) return;
    const weightVal = redistWeights[col.id]
      ? Number(redistWeights[col.id])
      : col.actual_collected_weight_kg ?? col.listing?.weight_kg ?? undefined;
    const mealsVal = mealsServed[col.id] ? Number(mealsServed[col.id]) : undefined;
    try {
      await dataService.confirmRedistribution({
        collectionId: col.id,
        actorId: user.id,
        actualWeightKg: weightVal,
        actualMealsServed: mealsVal,
        notes: notes[col.id],
      });
      toast.success('Redistribution confirmed! Impact dashboard and badges updated.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to confirm redistribution');
    }
  };

  const handleCancelReservation = async (col: CollectionRecord) => {
    if (!user) return;
    try {
      await dataService.cancelCollectionReservation(col.id, user.id, 'Collector cancelled before pickup.');
      toast.info('Reservation cancelled.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to cancel reservation');
    }
  };

  const activeCollections = collections.filter((c) => c.status === 'reserved' || c.status === 'collected');

  return (
    <DashboardLayout
      title="My Collection Requests & Active Pickups"
      subtitle="Verify one-time pickup codes on site and confirm community redistribution."
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-8">
          {/* Active Pickups & Redistribution */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-[#202822] tabular-nums">
              Approved Pickups &amp; Redistributions ({activeCollections.length})
            </h2>
            {activeCollections.length === 0 ? (
              <EmptyState
                title="No active pickups"
                description="Once a donor approves your request, your pickup reference and verification workflow appear here."
              />
            ) : (
              activeCollections.map((col) => (
                <div
                  key={col.id}
                  className="space-y-4 rounded-lg border border-[#214E36]/25 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-md bg-[#E8EEE5] px-2.5 py-1 text-xs font-medium tabular-nums text-[#214E36]">
                        Ref: {col.collection_reference} · {col.status.toUpperCase()}
                      </span>
                      <h3 className="mt-2 text-base font-semibold text-[#202822]">
                        {col.listing?.title || 'Surplus Food Pickup'}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#647067]">
                        From: {col.donor_profile?.organisation_name || 'Donor'} ·{' '}
                        {col.listing?.pickup_address}
                      </p>
                      {col.pickup_code_plain && col.status === 'reserved' && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#F3D79A] bg-[#FEF3C7]/60 px-2.5 py-1 text-xs font-medium tabular-nums text-[#92400E]">
                          <KeyRound className="h-3.5 w-3.5 text-[#B45309]" />
                          Demo One-Time Pickup Code: <span className="font-mono font-semibold">{col.pickup_code_plain}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {col.status === 'reserved' && (
                    <div className="grid gap-3 rounded-md border border-[#DFE5DE] bg-[#F7F7F2] p-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-medium text-[#202822]">
                          One-Time Pickup Code
                        </label>
                        <input
                          value={pickupCodes[col.id] || ''}
                          onChange={(e) =>
                            setPickupCodes((prev) => ({ ...prev, [col.id]: e.target.value }))
                          }
                          placeholder="6-digit code"
                          className="input-field mt-1 font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#202822]">
                          Inspection / Condition Notes
                        </label>
                        <input
                          value={notes[col.id] || ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [col.id]: e.target.value }))
                          }
                          placeholder="Packaging & temp ok"
                          className="input-field mt-1"
                        />
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmPickup(col, false)}
                          className="btn-primary text-xs"
                        >
                          <PackageCheck className="h-3.5 w-3.5" /> Confirm Pickup
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmPickup(col, true)}
                          className="btn-destructive text-xs"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject Food
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelReservation(col)}
                          className="btn-secondary text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {col.status === 'collected' && (
                    <div className="grid gap-3 rounded-md border border-[#214E36]/20 bg-[#E8EEE5]/50 p-4 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs font-medium text-[#202822]">
                          Redistributed Weight (kg)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={
                            redistWeights[col.id] ??
                            String(col.actual_collected_weight_kg ?? col.listing?.weight_kg ?? '')
                          }
                          onChange={(e) =>
                            setRedistWeights((prev) => ({ ...prev, [col.id]: e.target.value }))
                          }
                          className="input-field mt-1 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#202822]">
                          Actual Meals Served
                        </label>
                        <input
                          type="number"
                          value={mealsServed[col.id] || ''}
                          onChange={(e) =>
                            setMealsServed((prev) => ({ ...prev, [col.id]: e.target.value }))
                          }
                          placeholder="e.g. 50"
                          className="input-field mt-1 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#202822]">
                          Distribution Notes
                        </label>
                        <input
                          value={notes[col.id] || ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [col.id]: e.target.value }))
                          }
                          placeholder="Distributed at shelter"
                          className="input-field mt-1"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={() => handleConfirmRedistribution(col)}
                          className="btn-primary w-full text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Redistribution
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          {/* All Request History */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#202822] tabular-nums">
              Submitted Requests ({requests.length})
            </h2>
            {requests.length === 0 ? (
              <EmptyState
                title="No requests submitted yet"
                description="Browse available surplus food to submit your first collection request."
              />
            ) : (
              <div className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
                <div className="divide-y divide-[#DFE5DE]">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#202822]">
                            {r.listing?.title || 'Food Listing'}
                          </span>
                          <RequestStatusBadge status={r.status} />
                        </div>
                        <p className="mt-1 text-xs tabular-nums text-[#647067]">
                          Pickup requested: {formatLocalDateTime(r.requested_pickup_at)}
                        </p>
                        {r.rejection_reason && (
                          <p className="mt-1 text-xs text-[#B42318]">{r.rejection_reason}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

