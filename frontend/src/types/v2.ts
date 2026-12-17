import type { DietaryType, FoodCategory, QuantityUnit } from '@/types/domain';

export type AllocationMode = 'whole' | 'split';

export interface SplitAllocationSummary {
  listing_id: string;
  allocation_mode: AllocationMode;
  total_quantity: number;
  minimum_claim_quantity?: number;
  unit: QuantityUnit;
  reserved_quantity: number;
  collected_quantity: number;
  completed_quantity: number;
  remaining_quantity: number;
}

export interface SplitAllocationRequest {
  id: string;
  listing_id: string;
  collector_id: string;
  collector_name?: string;
  requested_quantity: number;
  unit: QuantityUnit;
  requested_pickup_at: string;
  contact_person: string;
  contact_number: string;
  transport_available: boolean;
  message?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  created_at: string;
}

export interface SplitAllocationRecord {
  id: string;
  listing_id: string;
  request_id: string;
  donor_id: string;
  collector_id: string;
  collector_name?: string;
  allocated_quantity: number;
  unit: QuantityUnit;
  collection_reference: string;
  pickup_code_plain?: string;
  pickup_qr_token_plain?: string;
  pickup_code_attempts?: number;
  status: 'reserved' | 'collected' | 'completed' | 'cancelled' | 'rejected_at_pickup';
  actual_meals_served?: number | null;
  actual_redistributed_weight_kg?: number | null;
  created_at: string;
}

export interface RescueEvent {
  id: string;
  listing_id: string;
  listing_title?: string;
  donor_id: string;
  trigger_mode: 'automatic' | 'manual';
  reason: string;
  escalation_level: number;
  latest_feasible_pickup_at: string;
  status: 'active' | 'escalated' | 'resolved' | 'closed_expired' | 'cancelled';
  alerts_sent?: number;
  created_at: string;
}

export interface DemandRecord {
  id: string;
  collector_id: string;
  collector_name?: string;
  demand_date: string;
  food_category: FoodCategory;
  dietary_type: DietaryType;
  required_quantity: number;
  fulfilled_quantity?: number;
  unit: QuantityUnit;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  status: 'open' | 'partially_fulfilled' | 'fulfilled' | 'cancelled';
  created_at: string;
}

export interface FoodPassportData {
  collection_reference: string;
  mode: 'whole' | 'split';
  food_title: string;
  category: FoodCategory;
  dietary_type: DietaryType;
  original_quantity: number;
  allocated_quantity: number;
  unit: QuantityUnit;
  prepared_at: string;
  safe_consume_by: string;
  storage_conditions: string;
  allergens?: string | null;
  donor_organisation: string;
  collector_organisation: string;
  city: string;
  status: string;
  pickup_confirmed_at?: string | null;
  redistribution_confirmed_at?: string | null;
  verified_weight_kg?: number | null;
  actual_meals_served?: number | null;
  events: Array<{
    id: string;
    event_type: string;
    event_title: string;
    actor_role?: string;
    actor_organisation?: string;
    occurred_at: string;
  }>;
}

