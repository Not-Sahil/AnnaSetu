import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, KeyRound, XCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectionRecord, CollectionRequest } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { formatLocalDateTime } from '@/utils/urgency';

export function DonorRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastApproval, setLastApproval] = useState<{ ref: string; code: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [reqs, cols] = await Promise.all([
        dataService.getDonorRequests(user.id),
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

  const handleApprove = async (id: string) => {
    if (!user) return;
    try {
      const res = await dataService.approveCollectionRequest(id, user.id);
      setLastApproval({ ref: res.collection_reference, code: res.pickup_code });
      toast.success(`Approved! Reference: ${res.collection_reference}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval error');
    }
  };

  const handleReject = async (id: string) => {
    if (!user) return;
    try {
      await dataService.rejectCollectionRequest(id, user.id, 'Declined by donor.');
      toast.info('Request rejected.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rejection error');
    }
  };

  const handleConfirmHandover = async (col: CollectionRecord) => {
    if (!user) return;
    try {
      await dataService.confirmPickup({
        collectionId: col.id,
        actorId: user.id,
        actualQuantity: col.listing?.quantity,
        actualWeightKg: col.listing?.weight_kg ?? undefined,
      });
      toast.success('Pickup confirmed!');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not confirm pickup');
    }
  };

  return (
    <DashboardLayout
      title="Incoming Collection Requests"
      subtitle="Review NGO requests and approve one collector atomically per listing."
    >
      {lastApproval && (
        <div className="mb-5 rounded-lg border border-[#214E36]/30 bg-[#E8EEE5] p-4 text-sm text-[#202822]">
          <div className="flex items-center gap-2 font-semibold text-[#214E36]">
            <KeyRound className="h-4 w-4" />
            Reservation locked — Reference <span className="tabular-nums">{lastApproval.ref}</span>
          </div>
          <p className="mt-1 text-xs text-[#647067]">
            One-time pickup verification code:{' '}
            <strong className="font-mono text-sm font-semibold tabular-nums text-[#202822]">
              {lastApproval.code}
            </strong>
          </p>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No collection requests yet"
          description="Requests from NGOs and shelters for your surplus food listings will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
          <div className="divide-y divide-[#DFE5DE]">
            {requests.map((req) => {
              const linkedCol = collections.find((c) => c.request_id === req.id);
              return (
                <div
                  key={req.id}
                  className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-sm font-semibold text-[#202822]">
                        {req.collector_profile?.organisation_name || 'Collector Organisation'}
                      </h3>
                      <RequestStatusBadge status={req.status} />
                    </div>
                    <p className="text-xs text-[#647067] tabular-nums">
                      Listing: <span className="font-medium text-[#202822]">{req.listing?.title}</span>
                      {' · '}Requested pickup: {formatLocalDateTime(req.requested_pickup_at)}
                    </p>
                    {req.collector_profile?.preferences && (
                      <p className="text-xs text-[#647067] tabular-nums">
                        Max capacity: {req.collector_profile.preferences.maximum_collection_capacity}{' '}
                        {req.collector_profile.preferences.capacity_unit} · Cold chain:{' '}
                        {req.collector_profile.preferences.refrigeration_available ? 'Yes' : 'No'}
                      </p>
                    )}
                    <p className="text-xs text-[#202822] tabular-nums">
                      Contact: {req.contact_person} ({req.contact_number})
                    </p>
                    {req.message && (
                      <p className="border-l-2 border-[#DFE5DE] pl-2.5 text-xs text-[#647067]">
                        &ldquo;{req.message}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.status === 'pending' && req.listing?.status === 'available' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(req.id)}
                          className="btn-primary text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Request
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(req.id)}
                          className="btn-destructive text-xs"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    {linkedCol && linkedCol.status === 'reserved' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmHandover(linkedCol)}
                        className="btn-secondary border-[#214E36]/30 bg-[#E8EEE5] text-xs text-[#214E36] hover:bg-[#DFE7DC] tabular-nums"
                      >
                        Confirm Pickup Handover ({linkedCol.collection_reference})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
