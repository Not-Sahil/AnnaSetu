import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, Edit3, KeyRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectionRecord, CollectionRequest, FoodListing } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { RequestStatusBadge, StatusBadge } from '@/components/common/StatusBadge';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { ExpiryCountdown } from '@/components/common/ExpiryCountdown';
import { CollectionTimeline, FoodSafetyChecklist } from '@/components/food/FoodComponents';
import { CATEGORY_LABELS, DIETARY_LABELS, formatLocalDateTime, getDefaultChecklist } from '@/utils/urgency';

export function DonorListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [listing, setListing] = useState<FoodListing | null>(null);
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collection, setCollection] = useState<CollectionRecord | null>(null);
  const [approvedBanner, setApprovedBanner] = useState<{ reference: string; code: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id || !user) return;
    setLoading(true);
    try {
      const [item, allReqs, allCols] = await Promise.all([
        dataService.getListingById(id),
        dataService.getDonorRequests(user.id),
        dataService.getCollectionsForUser(user.id),
      ]);
      setListing(item);
      setRequests(allReqs.filter((r) => r.listing_id === id));
      setCollection(allCols.find((c) => c.listing_id === id) || null);
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (reqId: string) => {
    if (!user) return;
    setBusyId(reqId);
    try {
      const res = await dataService.approveCollectionRequest(reqId, user.id);
      setApprovedBanner({ reference: res.collection_reference, code: res.pickup_code });
      toast.success(`Approved! Ref: ${res.collection_reference} | Code: ${res.pickup_code}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (reqId: string) => {
    if (!user) return;
    setBusyId(reqId);
    try {
      await dataService.rejectCollectionRequest(reqId, user.id, 'Declined by donor.');
      toast.info('Request declined.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to reject');
    } finally {
      setBusyId(null);
    }
  };

  const handleDonorConfirmPickup = async () => {
    if (!user || !collection) return;
    setBusyId(collection.id);
    try {
      await dataService.confirmPickup({
        collectionId: collection.id,
        actorId: user.id,
        actualQuantity: listing?.quantity,
        actualWeightKg: listing?.weight_kg ?? undefined,
        conditionNotes: 'Handed over in good condition.',
      });
      toast.success('Pickup confirmed!');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not confirm pickup');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout
      title={listing?.title || 'Listing Details'}
      subtitle="Inspect listing lifecycle, safety declarations, and incoming collector requests."
      actions={
        listing && ['draft', 'available'].includes(listing.status) ? (
          <Link
            to={`/donor/listings/${listing.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1F2937]"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit Listing
          </Link>
        ) : undefined
      }
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !listing ? (
        <ErrorState message="Listing not found." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {approvedBanner && (
              <div className="rounded-2xl border border-[#22C55E] bg-[#DCFCE7]/80 p-5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                  <KeyRound className="h-5 w-5" />
                  Listing Atomically Reserved!
                </div>
                <p className="mt-1 text-xs text-[#1F2937]">
                  Collection Reference: <strong>{approvedBanner.reference}</strong> • One-Time
                  Pickup Code: <strong className="text-base">{approvedBanner.code}</strong>
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={listing.status} />
                <UrgencyBadge safeConsumeBy={listing.safe_consume_by} />
                <ExpiryCountdown safeConsumeBy={listing.safe_consume_by} />
              </div>
              <p className="mt-4 text-sm text-[#64748B]">{listing.description}</p>

              <div className="mt-5 grid gap-3 rounded-2xl bg-[#FAFAF5] p-4 text-xs sm:grid-cols-2">
                <div><strong>Category:</strong> {CATEGORY_LABELS[listing.category]}</div>
                <div><strong>Dietary:</strong> {DIETARY_LABELS[listing.dietary_type]}</div>
                <div>
                  <strong>Quantity:</strong> {listing.quantity} {listing.unit}
                  {listing.weight_kg ? ` (${listing.weight_kg} kg)` : ''}
                </div>
                <div><strong>Allergens:</strong> {listing.allergens || 'None specified'}</div>
                <div><strong>Prepared:</strong> {formatLocalDateTime(listing.prepared_at)}</div>
                <div><strong>Safe Consume By:</strong> {formatLocalDateTime(listing.safe_consume_by)}</div>
                <div><strong>Pickup Window:</strong> {formatLocalDateTime(listing.pickup_start)} – {formatLocalDateTime(listing.pickup_end)}</div>
                <div><strong>Address:</strong> {listing.pickup_address}, {listing.city}</div>
              </div>
            </div>

            {/* Requests */}
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-[#1F2937]">Collection Requests ({requests.length})</h2>
              <div className="mt-4 space-y-3">
                {requests.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No requests received yet.</p>
                ) : (
                  requests.map((req) => (
                    <div key={req.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#1F2937]">
                              {req.collector_profile?.organisation_name || 'Collector'}
                            </span>
                            <RequestStatusBadge status={req.status} />
                          </div>
                          <p className="mt-1 text-xs text-[#64748B]">
                            Contact: {req.contact_person} ({req.contact_number}) • Transport:{' '}
                            {req.transport_available ? 'Yes' : 'Needs coordination'}
                          </p>
                          <p className="mt-1 text-xs text-[#64748B]">
                            Requested Pickup: {formatLocalDateTime(req.requested_pickup_at)}
                          </p>
                          {req.message && (
                            <p className="mt-1.5 text-xs italic text-[#1F2937]">&ldquo;{req.message}&rdquo;</p>
                          )}
                        </div>

                        {req.status === 'pending' && listing.status === 'available' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleApprove(req.id)}
                              className="rounded-xl bg-[#166534] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60"
                            >
                              {busyId === req.id ? 'Locking...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleReject(req.id)}
                              className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-red-50"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <FoodSafetyChecklist
              value={listing.safety_check?.checklist_data || getDefaultChecklist(false)}
              readOnly
            />
          </div>

          <div className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-[#1F2937]">Redistribution Progress</h3>
              <div className="mt-4">
                <CollectionTimeline
                  listingStatus={listing.status}
                  hasRequests={requests.length > 0}
                  pickupConfirmedAt={collection?.pickup_confirmed_at}
                  redistributionConfirmedAt={collection?.redistribution_confirmed_at}
                />
              </div>

              {collection && collection.status === 'reserved' && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs text-[#64748B]">
                    Ref: <strong>{collection.collection_reference}</strong>
                    {collection.pickup_code_plain ? ` • Code: ${collection.pickup_code_plain}` : ''}
                  </p>
                  <button
                    type="button"
                    disabled={busyId === collection.id}
                    onClick={handleDonorConfirmPickup}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Handover / Pickup
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

