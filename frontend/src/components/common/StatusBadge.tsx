import type { ListingStatus, RequestStatus, VerificationStatus } from '@/types/domain';
import { STATUS_LABELS } from '@/utils/urgency';

const LISTING_STYLE: Record<ListingStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  available: 'bg-[#DCFCE7] text-[#14532D] border-[#22C55E]/30',
  reserved: 'bg-amber-50 text-amber-800 border-amber-200',
  collected: 'bg-sky-50 text-sky-800 border-sky-200',
  completed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  expired: 'bg-red-50 text-[#DC2626] border-red-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LISTING_STYLE[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

const REQ_STYLE: Record<RequestStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  accepted: 'bg-[#DCFCE7] text-[#14532D] border-[#22C55E]/30',
  rejected: 'bg-red-50 text-[#DC2626] border-red-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  expired: 'bg-red-50 text-[#DC2626] border-red-200',
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${REQ_STYLE[status]}`}
    >
      {status}
    </span>
  );
}

const VERIFICATION_STYLE: Record<VerificationStatus, { cls: string; label: string }> = {
  verified: { cls: 'bg-[#DCFCE7] text-[#14532D] border-[#22C55E]/30', label: 'Verified Partner' },
  pending_review: { cls: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Pending Review' },
  unverified: { cls: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Unverified' },
  rejected: { cls: 'bg-red-50 text-[#DC2626] border-red-200', label: 'Verification Declined' },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const cfg = VERIFICATION_STYLE[status] || VERIFICATION_STYLE.unverified;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

