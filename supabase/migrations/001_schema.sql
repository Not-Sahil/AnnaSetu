-- AnnaSetu Migration 001: Core Schema, Constraints, and Indexes
-- Uses timezone-aware timestamps (TIMESTAMPTZ) and UUID primary keys.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  organisation_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('donor', 'collector')),
  organisation_type TEXT NOT NULL,
  phone TEXT NOT NULL,
  avatar_url TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Mumbai',
  postal_code TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  registration_details TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'pending_review', 'verified', 'rejected')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Collector Preferences
CREATE TABLE IF NOT EXISTS public.collector_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  daily_food_requirement NUMERIC(10, 2) NOT NULL DEFAULT 50 CHECK (daily_food_requirement >= 0),
  requirement_unit TEXT NOT NULL DEFAULT 'kg' CHECK (requirement_unit IN ('kg', 'portions', 'boxes', 'packets')),
  maximum_collection_capacity NUMERIC(10, 2) NOT NULL DEFAULT 100 CHECK (maximum_collection_capacity > 0),
  capacity_unit TEXT NOT NULL DEFAULT 'kg' CHECK (capacity_unit IN ('kg', 'portions', 'boxes', 'packets')),
  accepted_food_categories TEXT[] NOT NULL DEFAULT ARRAY['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other'],
  accepted_dietary_types TEXT[] NOT NULL DEFAULT ARRAY['vegetarian', 'vegan', 'non_vegetarian', 'other'],
  refrigeration_available BOOLEAN NOT NULL DEFAULT FALSE,
  storage_capabilities TEXT NOT NULL DEFAULT 'Dry and ambient storage',
  operating_hours TEXT NOT NULL DEFAULT '08:00 - 22:00',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Food Listings
CREATE TABLE IF NOT EXISTS public.food_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other')),
  dietary_type TEXT NOT NULL CHECK (dietary_type IN ('vegetarian', 'non_vegetarian', 'vegan', 'other')),
  quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'portions', 'boxes', 'packets')),
  weight_kg NUMERIC(10, 2) CHECK (weight_kg IS NULL OR weight_kg > 0),
  image_url TEXT,
  ingredients TEXT,
  allergens TEXT,
  prepared_at TIMESTAMPTZ NOT NULL,
  packaged_at TIMESTAMPTZ,
  safe_consume_by TIMESTAMPTZ NOT NULL,
  storage_conditions TEXT NOT NULL,
  refrigeration_required BOOLEAN NOT NULL DEFAULT FALSE,
  packaging_condition TEXT NOT NULL DEFAULT 'Sealed food-grade containers',
  pickup_address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Mumbai',
  postal_code TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  pickup_start TIMESTAMPTZ NOT NULL,
  pickup_end TIMESTAMPTZ NOT NULL,
  contact_person TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  pickup_instructions TEXT,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('draft', 'available', 'reserved', 'collected', 'completed', 'expired', 'cancelled')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_pickup_window_valid CHECK (pickup_end > pickup_start),
  CONSTRAINT chk_pickup_before_expiry CHECK (pickup_end <= safe_consume_by)
);

-- 4. Food Safety Checks
CREATE TABLE IF NOT EXISTS public.food_safety_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL UNIQUE REFERENCES public.food_listings(id) ON DELETE CASCADE,
  checklist_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  declaration_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  declared_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  declared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Collection Requests
CREATE TABLE IF NOT EXISTS public.collection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_pickup_at TIMESTAMPTZ NOT NULL,
  contact_person TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  transport_available BOOLEAN NOT NULL DEFAULT TRUE,
  handling_requirements_accepted BOOLEAN NOT NULL DEFAULT FALSE CHECK (handling_requirements_accepted = TRUE),
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  rejection_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Collections (Atomic Reservation, Pickup, and Redistribution Ledger)
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  request_id UUID NOT NULL UNIQUE REFERENCES public.collection_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collection_reference TEXT NOT NULL UNIQUE,
  pickup_code_hash TEXT NOT NULL,
  pickup_code_expires_at TIMESTAMPTZ NOT NULL,
  pickup_confirmed_at TIMESTAMPTZ,
  pickup_confirmed_by UUID REFERENCES public.profiles(id),
  actual_collected_quantity NUMERIC(10, 2),
  actual_collected_weight_kg NUMERIC(10, 2) CHECK (actual_collected_weight_kg IS NULL OR actual_collected_weight_kg >= 0),
  actual_redistributed_weight_kg NUMERIC(10, 2) CHECK (actual_redistributed_weight_kg IS NULL OR actual_redistributed_weight_kg >= 0),
  actual_meals_served INTEGER CHECK (actual_meals_served IS NULL OR actual_meals_served >= 0),
  redistribution_confirmed_at TIMESTAMPTZ,
  condition_notes TEXT,
  status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved', 'collected', 'completed', 'cancelled', 'rejected_at_pickup')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_entity_id UUID,
  related_entity_type TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  dedup_key TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  qualification_type TEXT NOT NULL CHECK (qualification_type IN ('completed_count', 'kg_rescued', 'rapid_response')),
  qualification_threshold NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. User Achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, achievement_id)
);

-- 10. Impact Factors (Configurable Illustrative Factors)
CREATE TABLE IF NOT EXISTS public.impact_factors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  food_category TEXT NOT NULL UNIQUE,
  kg_per_potential_meal NUMERIC(6, 3) NOT NULL DEFAULT 0.4,
  co2e_factor_per_kg NUMERIC(6, 3) NOT NULL DEFAULT 2.5,
  methodology TEXT NOT NULL,
  is_illustrative BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Activity Logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- CRITICAL DOUBLE-BOOKING PREVENTION & QUERY INDEXES
-- =====================================================================

-- Only ONE active/completed collection may ever exist per food listing
CREATE UNIQUE INDEX IF NOT EXISTS idx_collections_one_active_per_listing
  ON public.collections (listing_id)
  WHERE status IN ('reserved', 'collected', 'completed');

-- Prevent duplicate active/pending requests from the same collector for the same listing
CREATE UNIQUE INDEX IF NOT EXISTS idx_requests_one_pending_per_collector
  ON public.collection_requests (listing_id, collector_id)
  WHERE status IN ('pending', 'accepted');

-- Prevent duplicate notifications during retries
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup
  ON public.notifications (user_id, dedup_key)
  WHERE dedup_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_food_listings_status ON public.food_listings (status);
CREATE INDEX IF NOT EXISTS idx_food_listings_expiry ON public.food_listings (safe_consume_by);
CREATE INDEX IF NOT EXISTS idx_food_listings_donor ON public.food_listings (donor_id);
CREATE INDEX IF NOT EXISTS idx_food_listings_category ON public.food_listings (category);
CREATE INDEX IF NOT EXISTS idx_requests_listing_status ON public.collection_requests (listing_id, status);
CREATE INDEX IF NOT EXISTS idx_requests_collector_status ON public.collection_requests (collector_id, status);
CREATE INDEX IF NOT EXISTS idx_collections_donor ON public.collections (donor_id, status);
CREATE INDEX IF NOT EXISTS idx_collections_collector ON public.collections (collector_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);

-- Updated_at helper trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_collector_prefs_updated_at BEFORE UPDATE ON public.collector_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_food_listings_updated_at BEFORE UPDATE ON public.food_listings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_safety_checks_updated_at BEFORE UPDATE ON public.food_safety_checks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_collection_requests_updated_at BEFORE UPDATE ON public.collection_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_collections_updated_at BEFORE UPDATE ON public.collections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Default achievement definitions & illustrative impact factors
INSERT INTO public.achievements (slug, name, description, icon, qualification_type, qualification_threshold)
VALUES
  ('first-food-rescue', 'First Food Rescue', 'Completed your first verified surplus food redistribution.', 'Award', 'completed_count', 1),
  ('hunger-hero', 'Hunger Hero', 'Completed 5 verified food redistributions.', 'HeartHandshake', 'completed_count', 5),
  ('green-champion', 'Green Champion', 'Rescued 50 kg or more of surplus food.', 'Leaf', 'kg_rescued', 50),
  ('100-kg-rescuer', '100 kg Rescuer', 'Verified 100 kg of surplus food kept out of landfill.', 'Trophy', 'kg_rescued', 100),
  ('community-guardian', 'Community Guardian', 'Completed 10 verified community food deliveries.', 'ShieldCheck', 'completed_count', 10)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.impact_factors (food_category, kg_per_potential_meal, co2e_factor_per_kg, methodology, is_illustrative)
VALUES
  ('default', 0.400, 2.500, 'Illustrative hackathon baseline: 0.4 kg/potential meal and 2.5 kg CO2e/kg rescued.', TRUE),
  ('cooked_meals', 0.400, 2.500, 'Illustrative baseline for mixed cooked meals.', TRUE),
  ('bakery', 0.400, 2.500, 'Illustrative baseline for bakery items.', TRUE),
  ('fruits_vegetables', 0.400, 2.500, 'Illustrative baseline for fresh produce.', TRUE),
  ('packaged_food', 0.400, 2.500, 'Illustrative baseline for sealed packaged goods.', TRUE),
  ('dairy', 0.400, 2.500, 'Illustrative baseline for dairy items.', TRUE),
  ('other', 0.400, 2.500, 'Illustrative baseline for other edible food.', TRUE)
ON CONFLICT (food_category) DO NOTHING;

