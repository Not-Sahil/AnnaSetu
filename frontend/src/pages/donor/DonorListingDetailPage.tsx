import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, Edit3, KeyRound, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectorRecommendation } from '@/services/api/backendClient';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { ColdChainPanel } from '@/features/cold-chain/ColdChainPanel';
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
  const flags = useFeatureFlags();
  const [listing, setListing] = useState<FoodListing | null>(null);
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collection, setCollection] = useState<CollectionRecord | null>(null);
  const [recommendedCollectors, setRecommendedCollectors] = useState<CollectorRecommendation[]>([]);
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
      if (item && item.status === 'available') {
        dataService
          .getRecommendedCollectorsForListing(item)
          .then(setRecommendedCollectors)
          .catch(() => setRecommendedCollectors([]));
      } else {
        setRecommendedCollectors([]);
      }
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

  const handleReissueCode = async () => {
    if (!user || !collection) return;
    setBusyId(collection.id);
    try {
      const res = await dataService.reissuePickupCode(collection.id, user.id);
      setApprovedBanner({ reference: res.collection_reference, code: res.pickup_code });
      toast.success(`New pickup code issued (${res.pickup_code}). Previous codes invalidated.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to reissue pickup code');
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
            className="btn-secondary text-xs"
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
              <div className="rounded-lg border border-[#214E36]/30 bg-[#E8EEE5] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#214E36]">
                  <KeyRound className="h-4 w-4" />
                  Listing Atomically Reserved
                </div>
                <p className="mt-1 text-xs text-[#202822] tabular-nums">
                  Collection Reference: <strong>{approvedBanner.reference}</strong> · One-Time
                  Pickup Code: <strong className="font-mono text-sm">{approvedBanner.code}</strong>
                </p>
              </div>
            )}

            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={listing.status} />
                <UrgencyBadge safeConsumeBy={listing.safe_consume_by} />
                <ExpiryCountdown safeConsumeBy={listing.safe_consume_by} />
              </div>
              <p className="mt-4 text-sm text-[#647067]">{listing.description}</p>

              <div className="mt-5 grid gap-3 rounded-md border border-[#DFE5DE] bg-[#F7F7F2] p-4 text-xs tabular-nums sm:grid-cols-2">
                <div><strong className="font-medium text-[#202822]">Category:</strong> {CATEGORY_LABELS[listing.category]}</div>
                <div><strong className="font-medium text-[#202822]">Dietary:</strong> {DIETARY_LABELS[listing.dietary_type]}</div>
                <div>
                  <strong className="font-medium text-[#202822]">Quantity:</strong> {listing.quantity} {listing.unit}
                  {listing.weight_kg ? ` (${listing.weight_kg} kg)` : ''}
                </div>
                <div><strong className="font-medium text-[#202822]">Allergens:</strong> {listing.allergens || 'None specified'}</div>
                <div><strong className="font-medium text-[#202822]">Prepared:</strong> {formatLocalDateTime(listing.prepared_at)}</div>
                <div><strong className="font-medium text-[#202822]">Safe Consume By:</strong> {formatLocalDateTime(listing.safe_consume_by)}</div>
                <div><strong className="font-medium text-[#202822]">Pickup Window:</strong> {formatLocalDateTime(listing.pickup_start)} – {formatLocalDateTime(listing.pickup_end)}</div>
                <div><strong className="font-medium text-[#202822]">Address:</strong> {listing.pickup_address}, {listing.city}</div>
              </div>
            </div>

            {/* Requests */}
            <div className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
              <div className="border-b border-[#DFE5DE] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[#202822] tabular-nums">
                  Collection Requests ({requests.length})
                </h2>
              </div>
              {requests.length === 0 ? (
                <p className="p-5 text-xs text-[#647067]">No requests received yet.</p>
              ) : (
                <div className="divide-y divide-[#DFE5DE]">
                  {requests.map((req) => (
                    <div key={req.id} className="p-4 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#202822]">
                              {req.collector_profile?.organisation_name || 'Collector'}
                            </span>
                            <RequestStatusBadge status={req.status} />
                          </div>
                          <p className="mt-1 text-xs text-[#647067] tabular-nums">
                            Contact: {req.contact_person} ({req.contact_number}) · Transport:{' '}
                            {req.transport_available ? 'Yes' : 'Needs coordination'}
                          </p>
                          <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                            Requested Pickup: {formatLocalDateTime(req.requested_pickup_at)}
                          </p>
                          {req.message && (
                            <p className="mt-1.5 border-l-2 border-[#DFE5DE] pl-2.5 text-xs text-[#202822]">
                              &ldquo;{req.message}&rdquo;
                            </p>
                          )}
                        </div>

                        {req.status === 'pending' && listing.status === 'available' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleApprove(req.id)}
                              className="btn-primary text-xs"
                            >
                              {busyId === req.id ? 'Locking...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleReject(req.id)}
                              className="btn-destructive text-xs"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <FoodSafetyChecklist
              value={listing.safety_check?.checklist_data || getDefaultChecklist(false)}
              readOnly
            />

            {flags.coldChainMonitoring && <ColdChainPanel listingId={listing.id} />}
          </div>

          <div className="space-y-6 lg:col-span-4">
            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#202822]">Redistribution Progress</h3>
              <div className="mt-4">
                <CollectionTimeline
                  listingStatus={listing.status}
                  hasRequests={requests.length > 0}
                  pickupConfirmedAt={collection?.pickup_confirmed_at}
                  redistributionConfirmedAt={collection?.redistribution_confirmed_at}
                />
              </div>

              {collection && collection.status === 'reserved' && (
                <div className="mt-5 border-t border-[#DFE5DE] pt-4">
                  <p className="text-xs text-[#647067] tabular-nums">
                    Ref: <strong className="font-mono text-[#202822]">{collection.collection_reference}</strong>
                    {collection.pickup_code_plain ? ` · Code: ${collection.pickup_code_plain}` : ''}
                  </p>
                  <button
                    type="button"
                    disabled={busyId === collection.id}
                    onClick={handleDonorConfirmPickup}
                    className="btn-primary mt-3 w-full text-xs"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Handover / Pickup
                  </button>
                  <button
                    type="button"
                    disabled={busyId === collection.id}
                    onClick={handleReissueCode}
                    className="btn-secondary mt-2 w-full text-xs"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Reissue Pickup Code
                  </button>
                </div>
              )}

              {collection && flags.digitalFoodPassport && (
                <Link
                  to={`/passport/${collection.collection_reference}`}
                  className="mt-3 block text-center text-xs font-medium text-[#214E36] hover:underline"
                >
                  View Digital Food Passport ({collection.collection_reference})
                </Link>
              )}

              {flags.smartSplitAllocation && (
                <Link
                  to={`/donor/allocation/${listing.id}`}
                  className="btn-secondary mt-3 w-full justify-center text-xs text-[#214E36]"
                >
                  Open Smart Split Allocation
                </Link>
              )}
            </div>

            {listing.status === 'available' && (
              <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#202822]">
                    <Sparkles className="h-4 w-4 text-[#214E36]" />
                    Recommended Nearby Organisations
                  </h3>
                  <span className="rounded-md bg-[#E8EEE5] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#214E36]">
                    {recommendedCollectors.length} matched
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#647067]">
                  Deterministic compatibility score (proximity, demand, capacity &amp; storage).
                </p>
                <div className="mt-3 divide-y divide-[#DFE5DE] rounded-md border border-[#DFE5DE]">
                  {recommendedCollectors.length === 0 ? (
                    <p className="p-3 text-xs text-[#647067]">
                      No compatible organisations matched within range right now.
                    </p>
                  ) : (
                    recommendedCollectors.slice(0, 4).map((rec) => (
                      <div key={rec.collector_id} className="p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#202822]">{rec.organisation_name}</span>
                          <span className="rounded-md bg-[#214E36] px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
                            {Math.round(rec.match.score)}%
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] tabular-nums text-[#647067]">
                          {rec.match.approximate_distance_km != null
                            ? `~${rec.match.approximate_distance_km} km straight-line`
                            : rec.city || 'Nearby'}{' '}
                          · Cap: {rec.maximum_collection_capacity ?? '—'} {rec.capacity_unit || 'kg'} ·{' '}
                          {rec.refrigeration_available ? 'Cold-chain ready' : 'Ambient storage'}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

