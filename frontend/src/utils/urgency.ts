import { format, formatDistanceToNowStrict } from 'date-fns';
import type {
  DietaryType,
  FoodCategory,
  FoodListing,
  FoodSafetyChecklistData,
  ListingStatus,
  UrgencyLevel,
} from '@/types/domain';

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  cooked_meals: 'Cooked Meals',
  bakery: 'Bakery',
  fruits_vegetables: 'Fruits & Vegetables',
  packaged_food: 'Packaged Food',
  dairy: 'Dairy',
  other: 'Other',
};

export const DIETARY_LABELS: Record<DietaryType, string> = {
  vegetarian: 'Vegetarian',
  non_vegetarian: 'Non-Vegetarian',
  vegan: 'Vegan',
  other: 'Other / Unspecified',
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  available: 'Available',
  reserved: 'Reserved',
  collected: 'Collected',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

export const CATEGORY_DEFAULT_IMAGES: Record<FoodCategory, string> = {
  cooked_meals: '/images/cat-cooked-meals.jpg',
  bakery: '/images/cat-bakery.jpg',
  fruits_vegetables: '/images/cat-produce.jpg',
  packaged_food: '/images/cat-bakery.jpg',
  dairy: '/images/cat-cooked-meals.jpg',
  other: '/images/cat-produce.jpg',
};

export const SAFETY_CHECKLIST_ITEMS: Array<{
  key: keyof FoodSafetyChecklistData;
  label: string;
}> = [
  { key: 'handled_hygienically', label: 'Food has been handled hygienically.' },
  { key: 'appropriately_packaged', label: 'Food is appropriately packaged in clean food-grade containers.' },
  { key: 'storage_conditions_disclosed', label: 'Storage conditions have been accurately disclosed.' },
  { key: 'preparation_time_provided', label: 'Preparation date and time have been provided.' },
  { key: 'safe_consume_by_provided', label: 'Declared safe-consume-by deadline has been provided.' },
  { key: 'allergens_disclosed', label: 'Known allergens have been disclosed.' },
  { key: 'refrigeration_disclosed', label: 'Refrigeration requirements have been disclosed.' },
  { key: 'not_visibly_spoiled', label: 'Food is not visibly spoiled, contaminated, or damaged.' },
  {
    key: 'within_applicable_safety_limits',
    label: 'Food has not knowingly exceeded applicable safety or holding limits.',
  },
];

export function getDefaultChecklist(initial = false): FoodSafetyChecklistData {
  return {
    handled_hygienically: initial,
    appropriately_packaged: initial,
    storage_conditions_disclosed: initial,
    preparation_time_provided: initial,
    safe_consume_by_provided: initial,
    allergens_disclosed: initial,
    refrigeration_disclosed: initial,
    not_visibly_spoiled: initial,
    within_applicable_safety_limits: initial,
  };
}

export function calculateUrgency(safeConsumeBy: string, nowMs: number = Date.now()): UrgencyLevel {
  const diffMs = new Date(safeConsumeBy).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'expired';
  const hours = diffMs / (1000 * 60 * 60);
  if (hours <= 1) return 'urgent';
  if (hours <= 3) return 'priority';
  return 'normal';
}

export function formatRemainingTime(safeConsumeBy: string, nowMs: number = Date.now()): string {
  const diffMs = new Date(safeConsumeBy).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'Expired';

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((diffMs % 60000) / 1000);

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h left`;
  }
  if (hours >= 1) {
    return `${hours}h ${minutes}m left`;
  }
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s left`;
}

export function formatLocalDateTime(iso: string): string {
  try {
    return format(new Date(iso), 'dd MMM yyyy, hh:mm a');
  } catch {
    return iso;
  }
}

export function formatRelativeTime(iso: string): string {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return iso;
  }
}

export interface SafetyScreeningResult {
  outcome:
    | 'declaration_complete'
    | 'additional_information_required'
    | 'handling_requirements_incompatible'
    | 'collection_window_insufficient'
    | 'expired_or_blocked';
  label: string;
  eligible: boolean;
  reasons: string[];
}

export function evaluateListingSafety(
  listing: Pick<
    FoodListing,
    'safe_consume_by' | 'pickup_end' | 'refrigeration_required' | 'storage_conditions' | 'status'
  >,
  checklistData?: FoodSafetyChecklistData | null,
  collectorRefrigeration?: boolean,
  nowMs: number = Date.now()
): SafetyScreeningResult {
  const expiryMs = new Date(listing.safe_consume_by).getTime();
  const pickupEndMs = new Date(listing.pickup_end).getTime();

  if (listing.status === 'expired' || expiryMs <= nowMs) {
    return {
      outcome: 'expired_or_blocked',
      label: 'Expired or blocked',
      eligible: false,
      reasons: ['Declared safe-consume-by deadline has passed.'],
    };
  }

  if (pickupEndMs <= nowMs || expiryMs - nowMs < 15 * 60 * 1000) {
    return {
      outcome: 'collection_window_insufficient',
      label: 'Collection window insufficient',
      eligible: false,
      reasons: ['Pickup window has closed or fewer than 15 minutes remain.'],
    };
  }

  if (listing.refrigeration_required && collectorRefrigeration === false) {
    return {
      outcome: 'handling_requirements_incompatible',
      label: 'Handling requirements incompatible',
      eligible: false,
      reasons: ['Requires refrigeration, which is not enabled on collector profile.'],
    };
  }

  const allChecked =
    Boolean(checklistData) &&
    SAFETY_CHECKLIST_ITEMS.every((item) => Boolean(checklistData?.[item.key]));

  if (!allChecked || !listing.storage_conditions?.trim()) {
    return {
      outcome: 'additional_information_required',
      label: 'Additional information required',
      eligible: false,
      reasons: ['Complete donor food handling checklist and storage disclosure required.'],
    };
  }

  return {
    outcome: 'declaration_complete',
    label: 'Declaration complete',
    eligible: true,
    reasons: ['Donor handling declarations complete (not an independent certification).'],
  };
}
