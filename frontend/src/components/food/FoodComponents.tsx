import { AlertTriangle, CheckCircle2, MapPin, Scale, ShieldCheck, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FoodListing, FoodSafetyChecklistData, MatchEvaluation } from '@/types/domain';
import {
  CATEGORY_DEFAULT_IMAGES,
  CATEGORY_LABELS,
  DIETARY_LABELS,
  evaluateListingSafety,
  formatLocalDateTime,
  SAFETY_CHECKLIST_ITEMS,
} from '@/utils/urgency';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { ExpiryCountdown } from '@/components/common/ExpiryCountdown';

export function FoodSafetyChecklist({
  value,
  onChange,
  readOnly = false,
}: {
  value: FoodSafetyChecklistData;
  onChange?: (next: FoodSafetyChecklistData) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="rounded-lg border border-[#DFE5DE] bg-white p-5 shadow-card">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#214E36]" />
        <div>
          <h3 className="text-sm font-semibold text-[#202822]">
            Food Handling Declarations
          </h3>
          <p className="mt-0.5 text-xs text-[#647067]">
            Confirm each handling statement before publishing.
          </p>
        </div>
      </div>

      <div className="mt-4 divide-y divide-[#DFE5DE] rounded-md border border-[#DFE5DE]">
        {SAFETY_CHECKLIST_ITEMS.map((item) => (
          <label
            key={item.key}
            className={`flex items-start gap-3 bg-white px-3.5 py-2.5 text-xs ${
              readOnly ? 'cursor-default' : 'cursor-pointer hover:bg-[#F7F7F2]'
            }`}
          >
            <input
              type="checkbox"
              disabled={readOnly}
              checked={Boolean(value[item.key])}
              onChange={(e) => {
                if (!readOnly && onChange) {
                  onChange({ ...value, [item.key]: e.target.checked });
                }
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#214E36]"
            />
            <span className="text-[#202822]">{item.label}</span>
          </label>
        ))}
      </div>

      <div className="mt-3.5 flex items-start gap-2 rounded-md border border-[#F3D79A] bg-[#FEF3C7]/60 px-3 py-2.5 text-xs text-[#92400E]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
        <span>
          Donor food handling declarations are self-reported and do <strong>not</strong> constitute independent food safety or FSSAI certification.
        </span>
      </div>
    </div>
  );
}

export function MatchingScoreCard({ match }: { match: MatchEvaluation }) {
  return (
    <div className="rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 border-b border-[#DFE5DE] pb-2.5">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#214E36] tabular-nums">
          <Scale className="h-4 w-4" />
          {match.eligible ? `${Math.round(match.score)}% match compatibility` : 'Ineligible match'}
        </div>
        <span className="text-[11px] font-medium text-[#647067]">
          {match.score_type === 'proximity_fallback' ? 'Proximity estimate' : 'Weighted model'}
        </span>
      </div>

      {match.eligible ? (
        <ul className="mt-2.5 space-y-1.5 text-xs text-[#202822]">
          {match.reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#214E36]" />
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2.5 space-y-1 text-xs text-[#B42318]">
          {match.exclusion_reasons.map((reason) => (
            <li key={reason}>• {reason}</li>
          ))}
        </ul>
      )}
      <p className="mt-2.5 text-[11px] text-[#647067]">
        Deterministic compatibility score. Distances are approximate straight-line estimates.
      </p>
    </div>
  );
}

export function FoodCard({
  listing,
  match,
  portalRole,
  onQuickRequest,
}: {
  listing: FoodListing;
  match?: MatchEvaluation;
  portalRole: 'donor' | 'collector';
  onQuickRequest?: (listing: FoodListing) => void;
}) {
  const imageSrc = listing.image_url || CATEGORY_DEFAULT_IMAGES[listing.category];
  const safety = evaluateListingSafety(listing, listing.safety_check?.checklist_data);
  const detailPath =
    portalRole === 'donor' ? `/donor/listings/${listing.id}` : `/collector/food/${listing.id}`;
  const isClaimable =
    listing.status === 'available' && new Date(listing.safe_consume_by).getTime() > Date.now();

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-[#DFE5DE] bg-white shadow-card transition-colors hover:border-[#B6CCB0]">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F7F7F2]">
        <img src={imageSrc} alt={listing.title} className="h-full w-full object-cover" loading="lazy" />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <StatusBadge status={listing.status} />
          {listing.status === 'available' && <UrgencyBadge safeConsumeBy={listing.safe_consume_by} />}
        </div>
        {match?.eligible && (
          <div className="absolute right-2.5 top-2.5 rounded-md border border-[#DFE5DE] bg-white/95 px-2 py-0.5 text-xs font-semibold text-[#214E36] tabular-nums">
            {Math.round(match.score)}% match
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#647067]">
            <span>{CATEGORY_LABELS[listing.category]}</span>
            <span>{DIETARY_LABELS[listing.dietary_type]}</span>
          </div>

          <h3 className="mt-1 line-clamp-1 text-[15px] font-semibold text-[#202822]">
            {listing.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#647067]">
            {listing.donor_profile?.organisation_name || 'Verified Kitchen'} • {listing.city}
          </p>

          <div className="mt-3 flex items-center justify-between border-t border-[#DFE5DE] pt-2.5 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#202822]">
              <Utensils className="h-3.5 w-3.5 text-[#214E36]" />
              {listing.quantity} {listing.unit}
              {listing.weight_kg ? ` (${listing.weight_kg} kg)` : ''}
            </span>
            <span className="inline-flex items-center gap-1 text-[#647067]">
              <MapPin className="h-3.5 w-3.5 text-[#647067]" />
              {match?.approximate_distance_km != null
                ? `~${match.approximate_distance_km} km`
                : listing.city}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs">
            <ExpiryCountdown safeConsumeBy={listing.safe_consume_by} />
            <span className={safety.eligible ? 'text-xs font-medium text-[#214E36]' : 'text-xs font-medium text-[#B45309]'}>
              {safety.label}
            </span>
          </div>

          <p className="mt-1.5 text-[11px] text-[#647067] tabular-nums">
            Pickup until {formatLocalDateTime(listing.pickup_end)}
          </p>
        </div>

        <div className="mt-3.5 flex items-center gap-2 border-t border-[#DFE5DE] pt-3">
          {portalRole === 'collector' && onQuickRequest ? (
            <>
              <button
                type="button"
                disabled={!isClaimable}
                onClick={() => onQuickRequest(listing)}
                className="btn-primary flex-1 px-3 py-1.5 text-xs"
              >
                {isClaimable ? 'Request collection' : 'Unavailable'}
              </button>
              <Link to={detailPath} className="btn-secondary px-3 py-1.5 text-xs">
                Details
              </Link>
            </>
          ) : (
            <>
              <Link to={detailPath} className="btn-primary flex-1 px-3 py-1.5 text-xs">
                View listing
              </Link>
              {listing.request_count !== undefined && (
                <span className="rounded-md border border-[#DFE5DE] bg-[#F7F7F2] px-2.5 py-1.5 text-xs font-medium text-[#202822] tabular-nums">
                  {listing.request_count} req
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function CollectionTimeline({
  listingStatus,
  hasRequests,
  pickupConfirmedAt,
  redistributionConfirmedAt,
}: {
  listingStatus: FoodListing['status'];
  hasRequests?: boolean;
  pickupConfirmedAt?: string | null;
  redistributionConfirmedAt?: string | null;
}) {
  const steps = [
    { label: 'Listing published', done: listingStatus !== 'draft' },
    {
      label: 'Collection requested',
      done: Boolean(hasRequests) || ['reserved', 'collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Reserved & locked',
      done: ['reserved', 'collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Pickup confirmed',
      done: Boolean(pickupConfirmedAt) || ['collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Redistributed & impact logged',
      done: Boolean(redistributionConfirmedAt) || listingStatus === 'completed',
    },
  ];

  return (
    <ol className="space-y-2.5">
      {steps.map((s, idx) => (
        <li key={s.label} className="flex items-center gap-2.5 text-xs">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${
              s.done ? 'bg-[#214E36] text-white' : 'border border-[#DFE5DE] bg-[#F7F7F2] text-[#647067]'
            }`}
          >
            {idx + 1}
          </span>
          <span className={s.done ? 'font-medium text-[#202822]' : 'text-[#647067]'}>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
