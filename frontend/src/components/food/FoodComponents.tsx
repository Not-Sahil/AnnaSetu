import { AlertTriangle, CheckCircle2, MapPin, ShieldCheck, Sparkles, Utensils } from 'lucide-react';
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
    <div className="rounded-2xl border border-emerald-900/15 bg-[#FAFAF5] p-5">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#166534]" />
        <div>
          <h3 className="text-sm font-bold text-[#1F2937]">
            Structured Food Handling Declaration Checklist
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            All items must be verified by the donor before publishing.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {SAFETY_CHECKLIST_ITEMS.map((item) => (
          <label
            key={item.key}
            className={`flex items-start gap-3 rounded-xl border bg-white p-3 text-xs ${
              readOnly ? 'cursor-default' : 'cursor-pointer hover:border-[#166534]/40'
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
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#166534]"
            />
            <span className="font-medium text-[#1F2937]">{item.label}</span>
          </label>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
        <span>
          Food handling declarations do <strong>not</strong> constitute independent food safety or
          FSSAI certification. Collectors should inspect food condition at pickup.
        </span>
      </div>
    </div>
  );
}

export function MatchingScoreCard({ match }: { match: MatchEvaluation }) {
  return (
    <div className="rounded-2xl border border-[#22C55E]/30 bg-[#DCFCE7]/35 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#14532D]">
          <Sparkles className="h-4 w-4 text-[#166534]" />
          {match.eligible ? `${Math.round(match.score)}% Weighted Match` : 'Ineligible Match'}
        </div>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#64748B]">
          {match.score_type === 'proximity_fallback' ? 'Proximity Fallback' : 'Weighted Engine'}
        </span>
      </div>

      {match.eligible ? (
        <ul className="mt-2.5 space-y-1 text-xs text-[#1F2937]">
          {match.reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2.5 space-y-1 text-xs text-[#DC2626]">
          {match.exclusion_reasons.map((reason) => (
            <li key={reason}>• {reason}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[10px] text-[#64748B]">
        Deterministic compatibility score (not an AI probability). Distances are approximate straight-line.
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
    <article className="flex flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-card transition-all hover:shadow-elevated">
      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
        <img src={imageSrc} alt={listing.title} className="h-full w-full object-cover" loading="lazy" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <StatusBadge status={listing.status} />
          {listing.status === 'available' && <UrgencyBadge safeConsumeBy={listing.safe_consume_by} />}
        </div>
        {match?.eligible && (
          <div className="absolute right-3 top-3 rounded-full bg-[#14532D]/95 px-2.5 py-1 text-xs font-extrabold text-white shadow">
            {Math.round(match.score)}% Match
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="font-semibold text-[#166534]">{CATEGORY_LABELS[listing.category]}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-[#1F2937]">
              {DIETARY_LABELS[listing.dietary_type]}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-1 text-base font-bold text-[#1F2937]">{listing.title}</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {listing.donor_profile?.organisation_name || 'Verified Kitchen'} • {listing.city}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#FAFAF5] p-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#1F2937]">
              <Utensils className="h-3.5 w-3.5 text-[#166534]" />
              {listing.quantity} {listing.unit}
              {listing.weight_kg ? ` (${listing.weight_kg} kg)` : ''}
            </div>
            <div className="flex items-center justify-end gap-1 text-[#64748B]">
              <MapPin className="h-3.5 w-3.5 text-[#166534]" />
              {match?.approximate_distance_km != null
                ? `~${match.approximate_distance_km} km`
                : listing.city}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <ExpiryCountdown safeConsumeBy={listing.safe_consume_by} />
            <span
              className={`font-semibold ${
                safety.eligible ? 'text-[#166534]' : 'text-[#F59E0B]'
              }`}
            >
              {safety.label}
            </span>
          </div>

          <p className="mt-2 text-[11px] text-[#64748B]">
            Pickup until {formatLocalDateTime(listing.pickup_end)}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
          <Link
            to={detailPath}
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-bold text-[#1F2937] hover:bg-slate-50"
          >
            View Details
          </Link>
          {portalRole === 'collector' && onQuickRequest && (
            <button
              type="button"
              disabled={!isClaimable}
              onClick={() => onQuickRequest(listing)}
              className="flex-1 rounded-xl bg-[#166534] px-3 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isClaimable ? 'Request Collection' : 'Unavailable'}
            </button>
          )}
          {portalRole === 'donor' && listing.request_count !== undefined && (
            <span className="rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs font-bold text-[#14532D]">
              {listing.request_count} Req
            </span>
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
    { label: 'Listing Published', done: listingStatus !== 'draft' },
    {
      label: 'Collection Requested',
      done: Boolean(hasRequests) || ['reserved', 'collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Reserved & Locked',
      done: ['reserved', 'collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Pickup Confirmed',
      done: Boolean(pickupConfirmedAt) || ['collected', 'completed'].includes(listingStatus),
    },
    {
      label: 'Redistributed & Impact Logged',
      done: Boolean(redistributionConfirmedAt) || listingStatus === 'completed',
    },
  ];

  return (
    <ol className="space-y-3">
      {steps.map((s, idx) => (
        <li key={s.label} className="flex items-center gap-3 text-xs">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold ${
              s.done ? 'bg-[#166534] text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {idx + 1}
          </span>
          <span className={s.done ? 'font-bold text-[#1F2937]' : 'text-[#64748B]'}>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

