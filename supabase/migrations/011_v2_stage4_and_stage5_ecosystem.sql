-- AnnaSetu Migration 011 (v2 Stages 4 & 5): Ecosystem Expansion
-- Roles (volunteer, recovery_partner, admin), Verification Docs, Volunteers, Circular Recovery,
-- Recurring Drafts, Event Rescue, Cold-Chain Monitoring, Push Subscriptions, and CSR Records.
-- Strictly additive; preserves all existing v1 donor/collector accounts and data.

-- 1. Expand profiles.role safely (never allowing self-assignment of 'admin' on signup)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('donor', 'collector', 'volunteer', 'recovery_partner', 'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role TEXT;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'donor');
  -- Public signup may NEVER assign 'admin'
  IF v_role NOT IN ('donor', 'collector', 'volunteer', 'recovery_partner') THEN
    v_role := 'donor';
  END IF;

  INSERT INTO public.profiles (
    id, full_name, organisation_name, role, organisation_type, phone,
    address, city, postal_code, latitude, longitude, registration_details,
    verification_status, is_demo
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'AnnaSetu User'),
    COALESCE(NEW.raw_user_meta_data->>'organisation_name', 'Community Partner'),
    v_role,
    COALESCE(NEW.raw_user_meta_data->>'organisation_type', CASE
      WHEN v_role = 'donor' THEN 'Restaurant'
      WHEN v_role = 'collector' THEN 'NGO'
      WHEN v_role = 'volunteer' THEN 'Volunteer Driver'
      ELSE 'Composting Facility'
    END),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'address', 'Mumbai, Maharashtra'),
    COALESCE(NEW.raw_user_meta_data->>'city', 'Mumbai'),
    NEW.raw_user_meta_data->>'postal_code',
    NULLIF(NEW.raw_user_meta_data->>'latitude', '')::DOUBLE PRECISION,
    NULLIF(NEW.raw_user_meta_data->>'longitude', '')::DOUBLE PRECISION,
    NEW.raw_user_meta_data->>'registration_details',
    'unverified',
    COALESCE((NEW.raw_user_meta_data->>'is_demo')::BOOLEAN, FALSE)
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_role = 'collector' THEN
    INSERT INTO public.collector_preferences (collector_id) VALUES (NEW.id) ON CONFLICT (collector_id) DO NOTHING;
  ELSIF v_role = 'volunteer' THEN
    INSERT INTO public.volunteer_profiles (volunteer_id) VALUES (NEW.id) ON CONFLICT (volunteer_id) DO NOTHING;
  ELSIF v_role = 'recovery_partner' THEN
    INSERT INTO public.recovery_partner_profiles (partner_id) VALUES (NEW.id) ON CONFLICT (partner_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Admin Verification & Audit
CREATE TABLE IF NOT EXISTS public.verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  notes TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review', 'verified', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  listing_id UUID REFERENCES public.food_listings(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Volunteer Rescue Network
CREATE TABLE IF NOT EXISTS public.volunteer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  volunteer_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  vehicle_type TEXT NOT NULL DEFAULT 'Two-Wheeler / Compact Car',
  vehicle_capacity_kg NUMERIC(8, 2) NOT NULL DEFAULT 30,
  operating_area TEXT NOT NULL DEFAULT 'Mumbai',
  refrigeration_available BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_radius_km NUMERIC(6, 2) NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transport_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID REFERENCES public.collections(id) ON DELETE CASCADE,
  split_allocation_id UUID REFERENCES public.split_allocations(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collection_reference TEXT NOT NULL,
  food_title TEXT NOT NULL,
  pickup_area TEXT NOT NULL,
  drop_area TEXT NOT NULL,
  pickup_latitude DOUBLE PRECISION,
  pickup_longitude DOUBLE PRECISION,
  drop_latitude DOUBLE PRECISION,
  drop_longitude DOUBLE PRECISION,
  requires_refrigeration BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'picked_up', 'delivered', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transport_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.transport_tasks(id) ON DELETE CASCADE,
  volunteer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'picked_up', 'delivered', 'cancelled')),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_one_active_volunteer
  ON public.transport_assignments (task_id)
  WHERE status IN ('assigned', 'picked_up', 'delivered');

CREATE TABLE IF NOT EXISTS public.transport_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.transport_tasks(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  event_type TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Zero-Waste Circular Economy Network (strictly separated from human food)
CREATE TABLE IF NOT EXISTS public.recovery_partner_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_type TEXT NOT NULL DEFAULT 'composting' CHECK (partner_type IN ('composting', 'biogas', 'organic_processor')),
  daily_capacity_kg NUMERIC(10, 2) NOT NULL DEFAULT 200,
  accepted_waste_types TEXT[] NOT NULL DEFAULT ARRAY['plant_prep', 'expired_unpacked', 'spoiled_organic'],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_food_listing_id UUID REFERENCES public.food_listings(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  waste_type TEXT NOT NULL,
  quantity_kg NUMERIC(10, 2) NOT NULL CHECK (quantity_kg > 0),
  assessment_notes TEXT NOT NULL,
  eligibility_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'recovered', 'cancelled')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_listing_id UUID NOT NULL REFERENCES public.recovery_listings(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_pickup_at TIMESTAMPTZ NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_listing_id UUID NOT NULL UNIQUE REFERENCES public.recovery_listings(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES public.recovery_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.profiles(id),
  partner_id UUID NOT NULL REFERENCES public.profiles(id),
  recovery_method TEXT NOT NULL CHECK (recovery_method IN ('composting', 'biogas', 'organic_processing')),
  quantity_kg NUMERIC(10, 2) NOT NULL CHECK (quantity_kg > 0),
  recovered_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'recovered', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Recurring Donations (creates drafts/plans only, never auto-publishes food)
CREATE TABLE IF NOT EXISTS public.recurring_donation_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  dietary_type TEXT NOT NULL,
  expected_quantity NUMERIC(10, 2) NOT NULL CHECK (expected_quantity > 0),
  unit TEXT NOT NULL,
  pickup_window_start TEXT NOT NULL DEFAULT '20:00',
  pickup_window_end TEXT NOT NULL DEFAULT '21:30',
  preferred_collector_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recurring_donation_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.recurring_donation_templates(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly')),
  weekdays TEXT[] NOT NULL DEFAULT ARRAY['Mon', 'Wed', 'Fri'],
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recurring_donation_occurrences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES public.recurring_donation_schedules(id) ON DELETE CASCADE,
  occurrence_date DATE NOT NULL,
  draft_listing_id UUID REFERENCES public.food_listings(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft_pending_confirmation' CHECK (status IN ('draft_pending_confirmation', 'confirmed_published', 'skipped')),
  UNIQUE (schedule_id, occurrence_date)
);

-- 6. Event Rescue Planning
CREATE TABLE IF NOT EXISTS public.event_rescue_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organiser_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  location TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Mumbai',
  expected_attendance INTEGER NOT NULL CHECK (expected_attendance > 0),
  food_category TEXT NOT NULL,
  estimated_surplus_quantity NUMERIC(10, 2) NOT NULL CHECK (estimated_surplus_quantity >= 0),
  tentative_pickup_window TEXT NOT NULL,
  transport_needed BOOLEAN NOT NULL DEFAULT FALSE,
  confirmed_listing_id UUID REFERENCES public.food_listings(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'standby_ready', 'surplus_confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Cold-Chain Monitoring, Push Subscriptions & CSR Contributions
CREATE TABLE IF NOT EXISTS public.temperature_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  observer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('donation', 'pickup', 'delivery')),
  temperature_c NUMERIC(5, 2) NOT NULL,
  measurement_source TEXT NOT NULL DEFAULT 'manual_probe',
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.csr_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL,
  verified_kg_rescued NUMERIC(10, 2) NOT NULL DEFAULT 0,
  verified_meals_served INTEGER NOT NULL DEFAULT 0,
  certificate_code TEXT NOT NULL UNIQUE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- RLS & ATOMIC RPCS FOR STAGE 4/5
-- =====================================================================
ALTER TABLE public.verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_partner_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_donation_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_donation_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_donation_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_rescue_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.temperature_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csr_contributions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.verification_documents TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.volunteer_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.transport_tasks TO authenticated;
GRANT SELECT ON public.transport_assignments TO authenticated;
GRANT SELECT ON public.transport_events TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recovery_partner_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recovery_listings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recovery_requests TO authenticated;
GRANT SELECT ON public.recovery_collections TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recurring_donation_templates TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recurring_donation_schedules TO authenticated;
GRANT SELECT ON public.recurring_donation_occurrences TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.event_rescue_plans TO authenticated;
GRANT SELECT, INSERT ON public.temperature_observations TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.push_subscriptions TO authenticated;
GRANT SELECT ON public.csr_contributions TO authenticated;

CREATE POLICY "verif_docs_owner_or_admin" ON public.verification_documents FOR ALL TO authenticated
  USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "reports_owner_or_admin" ON public.user_reports FOR ALL TO authenticated
  USING (reporter_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "volunteer_profiles_select" ON public.volunteer_profiles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "volunteer_profiles_own" ON public.volunteer_profiles FOR ALL TO authenticated
  USING (volunteer_id = auth.uid()) WITH CHECK (volunteer_id = auth.uid());

CREATE POLICY "transport_tasks_select" ON public.transport_tasks FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "transport_tasks_create" ON public.transport_tasks FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "transport_assign_select" ON public.transport_assignments FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "transport_events_select" ON public.transport_events FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "recovery_partner_select" ON public.recovery_partner_profiles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "recovery_partner_own" ON public.recovery_partner_profiles FOR ALL TO authenticated
  USING (partner_id = auth.uid()) WITH CHECK (partner_id = auth.uid());

CREATE POLICY "recovery_listings_select" ON public.recovery_listings FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "recovery_listings_donor" ON public.recovery_listings FOR ALL TO authenticated
  USING (donor_id = auth.uid()) WITH CHECK (donor_id = auth.uid());

CREATE POLICY "recovery_requests_participants" ON public.recovery_requests FOR ALL TO authenticated
  USING (partner_id = auth.uid() OR EXISTS (SELECT 1 FROM public.recovery_listings rl WHERE rl.id = recovery_listing_id AND rl.donor_id = auth.uid()))
  WITH CHECK (partner_id = auth.uid());

CREATE POLICY "recovery_cols_participants" ON public.recovery_collections FOR SELECT TO authenticated
  USING (donor_id = auth.uid() OR partner_id = auth.uid());

CREATE POLICY "recurring_tpl_own" ON public.recurring_donation_templates FOR ALL TO authenticated
  USING (donor_id = auth.uid()) WITH CHECK (donor_id = auth.uid());
CREATE POLICY "recurring_sched_own" ON public.recurring_donation_schedules FOR ALL TO authenticated
  USING (donor_id = auth.uid()) WITH CHECK (donor_id = auth.uid());
CREATE POLICY "recurring_occ_own" ON public.recurring_donation_occurrences FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.recurring_donation_schedules s WHERE s.id = schedule_id AND s.donor_id = auth.uid()));

CREATE POLICY "event_plans_select" ON public.event_rescue_plans FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "event_plans_own" ON public.event_rescue_plans FOR ALL TO authenticated
  USING (organiser_id = auth.uid()) WITH CHECK (organiser_id = auth.uid());

CREATE POLICY "temp_obs_select" ON public.temperature_observations FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "temp_obs_insert" ON public.temperature_observations FOR INSERT TO authenticated WITH CHECK (observer_id = auth.uid());

CREATE POLICY "push_sub_own" ON public.push_subscriptions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "csr_own" ON public.csr_contributions FOR SELECT TO authenticated USING (organisation_id = auth.uid());

-- Atomic Volunteer Task Claim RPC (prevents 2 volunteers claiming same task)
CREATE OR REPLACE FUNCTION public.claim_transport_task(p_task_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_role TEXT;
  v_task public.transport_tasks%ROWTYPE;
  v_assign_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_actor_id;
  IF v_role <> 'volunteer' THEN
    RAISE EXCEPTION 'Only verified/registered volunteers may claim transport tasks.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_task FROM public.transport_tasks WHERE id = p_task_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transport task not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_task.status <> 'open' THEN
    RAISE EXCEPTION 'Transport task is already %.', v_task.status USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.transport_assignments (task_id, volunteer_id, status)
  VALUES (p_task_id, v_actor_id, 'assigned')
  RETURNING id INTO v_assign_id;

  UPDATE public.transport_tasks SET status = 'assigned' WHERE id = p_task_id;
  INSERT INTO public.transport_events (task_id, actor_id, event_type, notes)
  VALUES (p_task_id, v_actor_id, 'task_claimed', 'Volunteer accepted last-mile transport.');

  RETURN jsonb_build_object('assignment_id', v_assign_id, 'task_id', p_task_id, 'status', 'assigned');
END;
$$;

-- Admin Verification Decision RPC
CREATE OR REPLACE FUNCTION public.admin_set_verification_status(
  p_target_user_id UUID,
  p_status TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_role TEXT;
BEGIN
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id;
  IF v_actor_role <> 'admin' THEN
    RAISE EXCEPTION 'Unauthorised: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('verified', 'rejected', 'pending_review', 'unverified') THEN
    RAISE EXCEPTION 'Invalid verification status.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.profiles SET verification_status = p_status WHERE id = p_target_user_id;
  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_actor_id, 'admin_verification_decision', 'profile', p_target_user_id, jsonb_build_object('status', p_status, 'notes', p_notes));

  RETURN jsonb_build_object('user_id', p_target_user_id, 'verification_status', p_status);
END;
$$;

-- Private storage bucket for verification documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('verification-docs', 'verification-docs', FALSE, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "verif_docs_storage_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'verification-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "verif_docs_storage_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
  );

GRANT EXECUTE ON FUNCTION public.claim_transport_task(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_verification_status(UUID, TEXT, TEXT) TO authenticated;

