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
      subtitle="Inspect NGO profiles and approve one collector atomically per listing."
    >
      {lastApproval && (
        <div className="mb-6 rounded-2xl border border-[#22C55E] bg-[#DCFCE7] p-4 text-sm text-[#14532D]">
          <div className="flex items-center gap-2 font-extrabold">
            <KeyRound className="h-4 w-4" /> Reservation Locked — Reference {lastApproval.ref}
          </div>
          <p className="mt-1 text-xs">
            Share this one-time pickup code with the collector upon arrival:{' '}
            <strong className="text-sm">{lastApproval.code}</strong>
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
        <div className="space-y-4">
          {requests.map((req) => {
            const linkedCol = collections.find((c) => c.request_id === req.id);
            return (
              <div
                key={req.id}
                className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#1F2937]">
                        {req.collector_profile?.organisation_name || 'Collector Organisation'}
                      </h3>
                      <RequestStatusBadge status={req.status} />
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Listing: <strong>{req.listing?.title}</strong> • Requested Pickup:{' '}
                      {formatLocalDateTime(req.requested_pickup_at)}
                    </p>
                    {req.collector_profile?.preferences && (
                      <p className="text-xs text-[#64748B]">
                        Capacity: {req.collector_profile.preferences.maximum_collection_capacity}{' '}
                        {req.collector_profile.preferences.capacity_unit} • Cold Chain:{' '}
                        {req.collector_profile.preferences.refrigeration_available ? 'Yes' : 'No'}
                      </p>
                    )}
                    <p className="text-xs text-[#1F2937]">
                      Contact: {req.contact_person} ({req.contact_number})
                    </p>
                    {req.message && <p className="text-xs italic text-[#64748B]">&ldquo;{req.message}&rdquo;</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {req.status === 'pending' && req.listing?.status === 'available' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Approve Request
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-bold text-[#DC2626] hover:bg-red-50"
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </button>
                      </>
                    )}
                    {linkedCol && linkedCol.status === 'reserved' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmHandover(linkedCol)}
                        className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#14532D] hover:bg-[#166534] hover:text-white"
                      >
                        Confirm Pickup Handover ({linkedCol.collection_reference})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}

