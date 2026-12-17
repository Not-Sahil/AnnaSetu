export type UserRole = 'donor' | 'collector' | 'volunteer' | 'recovery_partner' | 'admin';

export type VerificationStatus = 'unverified' | 'pending_review' | 'verified' | 'rejected';

export type FoodCategory =
  | 'cooked_meals'
  | 'bakery'
  | 'fruits_vegetables'
  | 'packaged_food'
  | 'dairy'
  | 'other';

export type DietaryType = 'vegetarian' | 'non_vegetarian' | 'vegan' | 'other';

export type QuantityUnit = 'kg' | 'portions' | 'boxes' | 'packets';

export type ListingStatus =
  | 'draft'
  | 'available'
  | 'reserved'
  | 'collected'
  | 'completed'
  | 'expired'
  | 'cancelled';

export type UrgencyLevel = 'normal' | 'priority' | 'urgent' | 'expired';

export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';

export type CollectionStatus =
  | 'reserved'
  | 'collected'
  | 'completed'
  | 'cancelled'
  | 'rejected_at_pickup';

export interface Profile {
  id: string;
  full_name: string;
  organisation_name: string;
  role: UserRole;
  organisation_type: string;
  phone: string;
  avatar_url?: string | null;
  address: string;
  city: string;
  postal_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  registration_details?: string | null;
  verification_status: VerificationStatus;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CollectorPreferences {
  id: string;
  collector_id: string;
  daily_food_requirement: number;
  requirement_unit: QuantityUnit;
  maximum_collection_capacity: number;
  capacity_unit: QuantityUnit;
  accepted_food_categories: FoodCategory[];
  accepted_dietary_types: DietaryType[];
  refrigeration_available: boolean;
  storage_capabilities: string;
  operating_hours: string;
  updated_at: string;
}

export interface FoodSafetyChecklistData {
  handled_hygienically: boolean;
  appropriately_packaged: boolean;
  storage_conditions_disclosed: boolean;
  preparation_time_provided: boolean;
  safe_consume_by_provided: boolean;
  allergens_disclosed: boolean;
  refrigeration_disclosed: boolean;
  not_visibly_spoiled: boolean;
  within_applicable_safety_limits: boolean;
}

export interface FoodSafetyCheck {
  id: string;
  listing_id: string;
  checklist_data: FoodSafetyChecklistData;
  declaration_confirmed: boolean;
  declared_by: string;
  declared_at: string;
}

export interface FoodListing {
  id: string;
  donor_id: string;
  title: string;
  description: string;
  category: FoodCategory;
  dietary_type: DietaryType;
  quantity: number;
  unit: QuantityUnit;
  weight_kg?: number | null;
  image_url?: string | null;
  ingredients?: string | null;
  allergens?: string | null;
  prepared_at: string;
  packaged_at?: string | null;
  safe_consume_by: string;
  storage_conditions: string;
  refrigeration_required: boolean;
  packaging_condition: string;
  pickup_address: string;
  city: string;
  postal_code?: string | null;
  latitude: number;
  longitude: number;
  pickup_start: string;
  pickup_end: string;
  contact_person: string;
  contact_number: string;
  pickup_instructions?: string | null;
  status: ListingStatus;
  allocation_mode?: 'whole' | 'split';
  minimum_claim_quantity?: number | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
  donor_profile?: Pick<Profile, 'id' | 'organisation_name' | 'organisation_type' | 'city' | 'verification_status'>;
  safety_check?: FoodSafetyCheck | null;
  request_count?: number;
}

export interface CollectionRequest {
  id: string;
  listing_id: string;
  collector_id: string;
  requested_pickup_at: string;
  contact_person: string;
  contact_number: string;
  transport_available: boolean;
  handling_requirements_accepted: boolean;
  message?: string | null;
  status: RequestStatus;
  rejection_reason?: string | null;
  is_demo?: boolean;
  created_at: string;
  responded_at?: string | null;
  updated_at: string;
  listing?: FoodListing;
  collector_profile?: Profile & { preferences?: CollectorPreferences | null };
}

export interface CollectionRecord {
  id: string;
  listing_id: string;
  request_id: string;
  donor_id: string;
  collector_id: string;
  collection_reference: string;
  pickup_code_plain?: string; // Only visible in memory right after approval or in demo sandbox
  pickup_code_attempts?: number;
  pickup_code_expires_at: string;
  pickup_confirmed_at?: string | null;
  pickup_confirmed_by?: string | null;
  actual_collected_quantity?: number | null;
  actual_collected_weight_kg?: number | null;
  actual_redistributed_weight_kg?: number | null;
  actual_meals_served?: number | null;
  redistribution_confirmed_at?: string | null;
  condition_notes?: string | null;
  status: CollectionStatus;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
  listing?: FoodListing;
  donor_profile?: Pick<Profile, 'id' | 'organisation_name' | 'city'>;
  collector_profile?: Pick<Profile, 'id' | 'organisation_name' | 'city'>;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  related_entity_id?: string | null;
  related_entity_type?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Achievement {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  qualification_type: 'completed_count' | 'kg_rescued' | 'rapid_response';
  qualification_threshold: number;
  awarded_at?: string;
}

export interface MatchEvaluation {
  listing_id?: string | null;
  collector_id?: string | null;
  eligible: boolean;
  exclusion_reasons: string[];
  score: number;
  approximate_distance_km?: number | null;
  remaining_minutes: number;
  urgency_level: UrgencyLevel;
  demand_compatibility_score: number;
  capacity_compatibility_score: number;
  reasons: string[];
  score_type: string;
}

export interface ImpactSummary {
  total_food_rescued_kg: number;
  actual_meals_redistributed: number;
  estimated_potential_meals: number;
  illustrative_co2e_avoided_kg: number;
  completed_donations_count: number;
  active_donors: number;
  active_collectors: number;
  expired_listings_count: number;
  completion_rate_percent: number;
}

export interface LeaderboardEntry {
  user_id: string;
  organisation_name: string;
  organisation_type: string;
  city: string;
  completed_donations: number;
  total_kg_rescued: number;
  actual_meals_served: number;
}

