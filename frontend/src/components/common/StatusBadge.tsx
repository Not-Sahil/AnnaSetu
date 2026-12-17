import type { ListingStatus, RequestStatus, VerificationStatus } from '@/types/domain';
import { STATUS_LABELS } from '@/utils/urgency';

const LISTING_STYLE: Record<ListingStatus, string> = {
  draft: 'bg-[#F7F7F2] text-[#647067] border-[#DFE5DE]',
  available: 'bg-[#E8EEE5] text-[#214E36] border-[#C8D7C4]',
  reserved: 'bg-[#FEF3C7] text-[#B45309] border-[#F3D79A]',
  collected: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  completed: 'bg-[#E8EEE5] text-[#183B28] border-[#B6CCB0]',
  expired: 'bg-[#FEE4E2] text-[#B42318] border-[#F5C6C2]',
  cancelled: 'bg-[#F7F7F2] text-[#647067] border-[#DFE5DE]',
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${LISTING_STYLE[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

const REQ_STYLE: Record<RequestStatus, string> = {
  pending: 'bg-[#FEF3C7] text-[#B45309] border-[#F3D79A]',
  accepted: 'bg-[#E8EEE5] text-[#214E36] border-[#C8D7C4]',
  rejected: 'bg-[#FEE4E2] text-[#B42318] border-[#F5C6C2]',
  cancelled: 'bg-[#F7F7F2] text-[#647067] border-[#DFE5DE]',
  expired: 'bg-[#FEE4E2] text-[#B42318] border-[#F5C6C2]',
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${REQ_STYLE[status]}`}
    >
      {status}
    </span>
  );
}

const VERIFICATION_STYLE: Record<VerificationStatus, { cls: string; label: string }> = {
  verified: { cls: 'bg-[#E8EEE5] text-[#214E36] border-[#C8D7C4]', label: 'Verified partner' },
  pending_review: { cls: 'bg-[#FEF3C7] text-[#B45309] border-[#F3D79A]', label: 'Pending review' },
  unverified: { cls: 'bg-[#F7F7F2] text-[#647067] border-[#DFE5DE]', label: 'Unverified' },
  rejected: { cls: 'bg-[#FEE4E2] text-[#B42318] border-[#F5C6C2]', label: 'Declined' },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const cfg = VERIFICATION_STYLE[status] || VERIFICATION_STYLE.unverified;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
