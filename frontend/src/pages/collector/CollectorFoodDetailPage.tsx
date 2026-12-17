import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, MapPin, ShieldAlert, Truck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { dataService } from '@/services/data/dataService';
import { v2DataService } from '@/services/data/v2DataService';
import type { FoodListing } from '@/types/domain';
import type { SplitAllocationSummary } from '@/types/v2';
import { evaluateMatchFallback } from '@/utils/matching';
import {
  CATEGORY_DEFAULT_IMAGES,
  CATEGORY_LABELS,
  DIETARY_LABELS,
  formatLocalDateTime,
  getDefaultChecklist,
} from '@/utils/urgency';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { ExpiryCountdown } from '@/components/common/ExpiryCountdown';
import { FoodSafetyChecklist, MatchingScoreCard } from '@/components/food/FoodComponents';
import { FoodRescueMap } from '@/components/maps/LeafletComponents';

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export function CollectorFoodDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile, collectorPrefs } = useAuth();
  const flags = useFeatureFlags();
  const navigate = useNavigate();

  const [listing, setListing] = useState<FoodListing | null>(null);
  const [splitSummary, setSplitSummary] = useState<SplitAllocationSummary | null>(null);
  const [requestedQty, setRequestedQty] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [requestedPickupAt, setRequestedPickupAt] = useState('');
  const [contactPerson, setContactPerson] = useState(profile?.full_name || '');
  const [contactNumber, setContactNumber] = useState(profile?.phone || '');
  const [transportAvailable, setTransportAvailable] = useState(true);
  const [message, setMessage] = useState('');
  const [acceptedHandling, setAcceptedHandling] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    dataService
      .getListingById(id)
      .then((item) => {
        setListing(item);
        if (item) {
          const preferred = Math.max(Date.now() + 20 * 60000, new Date(item.pickup_start).getTime());
          const clamped = Math.min(preferred, new Date(item.pickup_end).getTime());
          setRequestedPickupAt(toLocalInput(new Date(clamped).toISOString()));
          if (flags.smartSplitAllocation && item.allocation_mode === 'split') {
            v2DataService
              .getSplitAllocationSummary(item.id)
              .then((sum) => {
                setSplitSummary(sum);
                setRequestedQty(
                  String(Math.min(sum.remaining_quantity || item.quantity, Math.max(sum.minimum_claim_quantity || 10, Math.round(item.quantity / 2))))
                );
              })
              .catch(() => setSplitSummary(null));
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id, flags.smartSplitAllocation]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !listing) return;
    if (!acceptedHandling) {
      toast.error('Please acknowledge storage and food handling requirements first.');
      return;
    }
    setSubmitting(true);
    try {
      if (flags.smartSplitAllocation && listing.allocation_mode === 'split') {
        const qtyNum = Number(requestedQty);
        if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
          throw new Error('Enter a valid partial quantity.');
        }
        await v2DataService.requestPartialCollection({
          listingId: listing.id,
          collectorId: user.id,
          requestedQuantity: qtyNum,
          requestedPickupAt: new Date(requestedPickupAt).toISOString(),
          contactPerson,
          contactNumber,
          transportAvailable,
          handlingAccepted: acceptedHandling,
          message,
        });
        toast.success(`Partial collection request (${qtyNum} ${listing.unit}) submitted!`);
      } else {
        await dataService.submitCollectionRequest(user.id, {
          listing_id: listing.id,
          requested_pickup_at: new Date(requestedPickupAt).toISOString(),
          contact_person: contactPerson,
          contact_number: contactNumber,
          transport_available: transportAvailable,
          handling_requirements_accepted: acceptedHandling,
          message,
        });
        toast.success('Collection request submitted! The donor has been notified.');
      }
      navigate('/collector/requests');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  const match = listing ? evaluateMatchFallback(listing, profile, collectorPrefs) : null;
  const isEligibleToRequest =
    listing &&
    listing.status === 'available' &&
    new Date(listing.safe_consume_by).getTime() > Date.now();

  return (
    <DashboardLayout
      title={listing?.title || 'Food Details'}
      subtitle="Review handling declarations, storage conditions, and submit a collection request."
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !listing ? (
        <ErrorState message="Food listing not found." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-card">
              <img
                src={listing.image_url || CATEGORY_DEFAULT_IMAGES[listing.category]}
                alt={listing.title}
                className="h-64 w-full object-cover"
              />
              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={listing.status} />
                  <UrgencyBadge safeConsumeBy={listing.safe_consume_by} />
                  <ExpiryCountdown safeConsumeBy={listing.safe_consume_by} />
                </div>

                <p className="text-sm text-[#64748B]">{listing.description}</p>

                <div className="grid gap-3 rounded-2xl bg-[#FAFAF5] p-4 text-xs sm:grid-cols-2">
                  <div><strong>Donor:</strong> {listing.donor_profile?.organisation_name || 'Donor'}</div>
                  <div><strong>Category:</strong> {CATEGORY_LABELS[listing.category]}</div>
                  <div><strong>Dietary Type:</strong> {DIETARY_LABELS[listing.dietary_type]}</div>
                  <div>
                    <strong>Quantity:</strong> {listing.quantity} {listing.unit}
                    {listing.weight_kg ? ` (${listing.weight_kg} kg)` : ''}
                  </div>
                  <div><strong>Allergens:</strong> {listing.allergens || 'None specified'}</div>
                  <div><strong>Refrigeration:</strong> {listing.refrigeration_required ? 'Required' : 'Not required'}</div>
                  <div><strong>Prepared:</strong> {formatLocalDateTime(listing.prepared_at)}</div>
                  <div><strong>Safe Consume By:</strong> {formatLocalDateTime(listing.safe_consume_by)}</div>
                  <div className="sm:col-span-2">
                    <strong>Storage &amp; Packaging:</strong> {listing.storage_conditions} • {listing.packaging_condition}
                  </div>
                  <div className="sm:col-span-2">
                    <strong>Pickup Window:</strong> {formatLocalDateTime(listing.pickup_start)} – {formatLocalDateTime(listing.pickup_end)}
                  </div>
                  <div className="sm:col-span-2">
                    <strong>Pickup Area:</strong> {listing.pickup_address}, {listing.city}
                  </div>
                  {listing.pickup_instructions && (
                    <div className="sm:col-span-2">
                      <strong>Instructions:</strong> {listing.pickup_instructions}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
              <div>
                <strong>Important Safety Notice:</strong> Donor food handling declarations do{' '}
                <strong>not</strong> constitute independent food safety certification. Inspect
                temperature, odour, and packaging integrity upon collection.
              </div>
            </div>

            <FoodSafetyChecklist
              value={listing.safety_check?.checklist_data || getDefaultChecklist(false)}
              readOnly
            />
          </div>

          <div className="space-y-6 lg:col-span-5">
            {match && <MatchingScoreCard match={match} />}

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1F2937]">
                <MapPin className="h-4 w-4 text-[#166534]" />
                Pickup Map Location
              </h3>
              <FoodRescueMap
                listings={[listing]}
                userCenter={[listing.latitude, listing.longitude]}
                heightClass="h-56"
              />
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                <Truck className="h-4 w-4 text-[#166534]" />
                Request Collection
              </h2>

              {!isEligibleToRequest ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    This listing is <strong>{listing.status}</strong> or expired and cannot accept
                    collection requests.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleSubmitRequest} className="mt-4 space-y-3.5">
                  {flags.smartSplitAllocation && listing.allocation_mode === 'split' && (
                    <div className="rounded-xl border border-emerald-900/15 bg-[#DCFCE7]/40 p-3 space-y-2">
                      <p className="text-xs font-bold text-[#14532D]">
                        Smart Split Donation • Remaining:{' '}
                        {splitSummary?.remaining_quantity ?? listing.quantity} / {listing.quantity}{' '}
                        {listing.unit}
                      </p>
                      <div>
                        <label className="block text-[11px] font-bold">
                          Requested Quantity ({listing.unit})
                        </label>
                        <input
                          type="number"
                          min={listing.minimum_claim_quantity ?? 1}
                          max={splitSummary?.remaining_quantity ?? listing.quantity}
                          step="any"
                          required
                          value={requestedQty}
                          onChange={(e) => setRequestedQty(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold">Requested Pickup Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={requestedPickupAt}
                      onChange={(e) => setRequestedPickupAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold">Collection Contact Person</label>
                    <input
                      required
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold">Contact Number</label>
                    <input
                      required
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
                    <input
                      type="checkbox"
                      checked={transportAvailable}
                      onChange={(e) => setTransportAvailable(e.target.checked)}
                      className="h-4 w-4 accent-[#166534]"
                    />
                    Dedicated pickup vehicle / transport available
                  </label>

                  <div>
                    <label className="block text-xs font-bold">Message to Donor (Optional)</label>
                    <textarea
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Mention insulated boxes or arrival details..."
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>

                  <label className="flex items-start gap-2 rounded-xl border border-emerald-900/15 bg-[#FAFAF5] p-3 text-xs font-semibold text-[#1F2937]">
                    <input
                      type="checkbox"
                      checked={acceptedHandling}
                      onChange={(e) => setAcceptedHandling(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#166534]"
                    />
                    <span>
                      I confirm our organisation can meet the stated storage, refrigeration, and
                      handling requirements for this donation.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#166534] py-3 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60"
                  >
                    {submitting ? 'Submitting Request...' : 'Submit Collection Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

