-- AnnaSetu Migration 010 (v2 Stage 2): Smart Split Allocation, Emergency SOS Rescue,
-- Demand Intelligence, and Digital Food Passport & QR Traceability.
-- Additive, non-breaking migration: preserves v1 whole-listing workflow & constraints.

-- =====================================================================
-- 1. SMART SPLIT DONATION & ATOMIC PARTIAL ALLOCATIONS
-- =====================================================================
ALTER TABLE public.food_listings
  ADD COLUMN IF NOT EXISTS allocation_mode TEXT NOT NULL DEFAULT 'whole'
    CHECK (allocation_mode IN ('whole', 'split')),
  ADD COLUMN IF NOT EXISTS minimum_claim_quantity NUMERIC(10, 2)
    CHECK (minimum_claim_quantity IS NULL OR minimum_claim_quantity > 0);

CREATE TABLE IF NOT EXISTS public.split_allocation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_quantity NUMERIC(10, 2) NOT NULL CHECK (requested_quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'portions', 'boxes', 'packets')),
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

CREATE UNIQUE INDEX IF NOT EXISTS idx_split_req_one_pending_per_collector
  ON public.split_allocation_requests (listing_id, collector_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_split_req_listing ON public.split_allocation_requests (listing_id, status);
CREATE INDEX IF NOT EXISTS idx_split_req_collector ON public.split_allocation_requests (collector_id, status);

CREATE TABLE IF NOT EXISTS public.split_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  request_id UUID NOT NULL UNIQUE REFERENCES public.split_allocation_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  allocated_quantity NUMERIC(10, 2) NOT NULL CHECK (allocated_quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'portions', 'boxes', 'packets')),
  allocated_weight_kg NUMERIC(10, 2) CHECK (allocated_weight_kg IS NULL OR allocated_weight_kg >= 0),
  collection_reference TEXT NOT NULL UNIQUE,
  pickup_code_hash TEXT NOT NULL,
  pickup_qr_token_hash TEXT NOT NULL,
  pickup_code_attempts INTEGER NOT NULL DEFAULT 0,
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

CREATE INDEX IF NOT EXISTS idx_split_alloc_listing ON public.split_allocations (listing_id, status);
CREATE INDEX IF NOT EXISTS idx_split_alloc_collector ON public.split_allocations (collector_id, status);

CREATE TABLE IF NOT EXISTS public.allocation_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  allocation_id UUID REFERENCES public.split_allocations(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  quantity_delta NUMERIC(10, 2) NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 2. EMERGENCY SOS FOOD RESCUE TABLES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.rescue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  trigger_mode TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_mode IN ('automatic', 'manual')),
  reason TEXT NOT NULL,
  escalation_level INTEGER NOT NULL DEFAULT 1,
  latest_feasible_pickup_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'escalated', 'resolved', 'closed_expired', 'cancelled')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rescue_one_active_per_listing
  ON public.rescue_events (listing_id)
  WHERE status IN ('active', 'escalated');

CREATE TABLE IF NOT EXISTS public.rescue_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rescue_event_id UUID NOT NULL REFERENCES public.rescue_events(id) ON DELETE CASCADE,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  match_score NUMERIC(5, 2),
  distance_km NUMERIC(7, 2),
  escalation_tier INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'viewed', 'accepted', 'declined', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rescue_event_id, collector_id)
);

CREATE TABLE IF NOT EXISTS public.rescue_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rescue_event_id UUID NOT NULL REFERENCES public.rescue_events(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES public.rescue_alerts(id) ON DELETE SET NULL,
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  response_status TEXT NOT NULL CHECK (response_status IN ('interested', 'claimed', 'declined', 'no_show')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 3. DEMAND INTELLIGENCE & HEATMAP TABLES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.demand_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  demand_date DATE NOT NULL DEFAULT CURRENT_DATE,
  food_category TEXT NOT NULL CHECK (food_category IN ('cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other')),
  dietary_type TEXT NOT NULL DEFAULT 'vegetarian' CHECK (dietary_type IN ('vegetarian', 'non_vegetarian', 'vegan', 'other')),
  required_quantity NUMERIC(10, 2) NOT NULL CHECK (required_quantity > 0),
  unit TEXT NOT NULL DEFAULT 'portions' CHECK (unit IN ('kg', 'portions', 'boxes', 'packets')),
  city TEXT NOT NULL DEFAULT 'Mumbai',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'partially_fulfilled', 'fulfilled', 'cancelled')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.demand_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demand_record_id UUID NOT NULL REFERENCES public.demand_records(id) ON DELETE CASCADE,
  collection_id UUID REFERENCES public.collections(id) ON DELETE SET NULL,
  split_allocation_id UUID REFERENCES public.split_allocations(id) ON DELETE SET NULL,
  allocated_quantity NUMERIC(10, 2) NOT NULL CHECK (allocated_quantity > 0),
  unit TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.demand_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date DATE NOT NULL DEFAULT CURRENT_DATE,
  city TEXT NOT NULL,
  food_category TEXT NOT NULL,
  total_required_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
  fulfilled_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unmet_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 4. DIGITAL FOOD PASSPORT & APPEND-ONLY TRACEABILITY LEDGER
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.passport_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_reference TEXT NOT NULL,
  listing_id UUID NOT NULL REFERENCES public.food_listings(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_title TEXT NOT NULL,
  actor_role TEXT,
  actor_organisation TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_passport_events_ref ON public.passport_events (collection_reference, occurred_at ASC);
CREATE INDEX IF NOT EXISTS idx_passport_events_listing ON public.passport_events (listing_id, occurred_at ASC);

-- =====================================================================
-- 5. RLS, NON-RECURSIVE HELPERS & EXPLICIT GRANTS
-- =====================================================================
ALTER TABLE public.split_allocation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.split_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allocation_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passport_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.split_allocation_requests TO authenticated;
GRANT SELECT ON public.split_allocations TO authenticated;
GRANT SELECT ON public.allocation_audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.rescue_events TO authenticated;
GRANT SELECT, UPDATE ON public.rescue_alerts TO authenticated;
GRANT SELECT, INSERT ON public.rescue_responses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.demand_records TO authenticated;
GRANT SELECT ON public.demand_allocations TO authenticated;
GRANT SELECT ON public.demand_snapshots TO authenticated, anon;
GRANT SELECT ON public.passport_events TO authenticated, anon;

CREATE POLICY "split_req_select_participants"
  ON public.split_allocation_requests FOR SELECT TO authenticated
  USING (collector_id = auth.uid() OR public.is_listing_donor(listing_id, auth.uid()));

CREATE POLICY "split_req_insert_collector"
  ON public.split_allocation_requests FOR INSERT TO authenticated
  WITH CHECK (
    collector_id = auth.uid()
    AND status = 'pending'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'collector')
  );

CREATE POLICY "split_req_update_participants"
  ON public.split_allocation_requests FOR UPDATE TO authenticated
  USING (collector_id = auth.uid() OR public.is_listing_donor(listing_id, auth.uid()))
  WITH CHECK (status IN ('cancelled', 'rejected'));

CREATE POLICY "split_alloc_select_participants"
  ON public.split_allocations FOR SELECT TO authenticated
  USING (donor_id = auth.uid() OR collector_id = auth.uid());

CREATE POLICY "alloc_audit_select_participants"
  ON public.allocation_audit_logs FOR SELECT TO authenticated
  USING (actor_id = auth.uid() OR public.is_listing_donor(listing_id, auth.uid()));

CREATE POLICY "rescue_events_select_authenticated"
  ON public.rescue_events FOR SELECT TO authenticated
  USING (TRUE);

CREATE POLICY "rescue_events_donor_manage"
  ON public.rescue_events FOR ALL TO authenticated
  USING (donor_id = auth.uid())
  WITH CHECK (donor_id = auth.uid());

CREATE POLICY "rescue_alerts_select_own"
  ON public.rescue_alerts FOR SELECT TO authenticated
  USING (
    collector_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.rescue_events re WHERE re.id = rescue_event_id AND re.donor_id = auth.uid())
  );

CREATE POLICY "rescue_alerts_update_own"
  ON public.rescue_alerts FOR UPDATE TO authenticated
  USING (collector_id = auth.uid())
  WITH CHECK (collector_id = auth.uid());

CREATE POLICY "rescue_responses_select_participants"
  ON public.rescue_responses FOR SELECT TO authenticated
  USING (
    collector_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.rescue_events re WHERE re.id = rescue_event_id AND re.donor_id = auth.uid())
  );

CREATE POLICY "rescue_responses_insert_own"
  ON public.rescue_responses FOR INSERT TO authenticated
  WITH CHECK (collector_id = auth.uid());

CREATE POLICY "demand_records_select_authenticated"
  ON public.demand_records FOR SELECT TO authenticated
  USING (TRUE);

CREATE POLICY "demand_records_manage_own"
  ON public.demand_records FOR ALL TO authenticated
  USING (collector_id = auth.uid())
  WITH CHECK (collector_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'collector'));

CREATE POLICY "demand_alloc_select_authenticated"
  ON public.demand_allocations FOR SELECT TO authenticated
  USING (TRUE);

CREATE POLICY "demand_snapshots_select_all"
  ON public.demand_snapshots FOR SELECT TO authenticated, anon
  USING (TRUE);

CREATE POLICY "passport_events_public_read"
  ON public.passport_events FOR SELECT TO authenticated, anon
  USING (TRUE);

-- Triggers for updated_at
CREATE TRIGGER trg_split_req_updated_at BEFORE UPDATE ON public.split_allocation_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_split_alloc_updated_at BEFORE UPDATE ON public.split_allocations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_rescue_events_updated_at BEFORE UPDATE ON public.rescue_events FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_demand_records_updated_at BEFORE UPDATE ON public.demand_records FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- 6. ATOMIC PARTIAL ALLOCATION & PASSPORT RPC FUNCTIONS
-- =====================================================================

-- Helper: Compute remaining allocatable quantity for a split listing
CREATE OR REPLACE FUNCTION public.get_listing_allocation_summary(p_listing_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_listing public.food_listings%ROWTYPE;
  v_reserved NUMERIC := 0;
  v_collected NUMERIC := 0;
  v_completed NUMERIC := 0;
  v_remaining NUMERIC := 0;
BEGIN
  SELECT * INTO v_listing FROM public.food_listings WHERE id = p_listing_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.allocation_mode = 'whole' THEN
    RETURN jsonb_build_object(
      'listing_id', v_listing.id,
      'allocation_mode', 'whole',
      'total_quantity', v_listing.quantity,
      'unit', v_listing.unit,
      'reserved_quantity', CASE WHEN v_listing.status = 'reserved' THEN v_listing.quantity ELSE 0 END,
      'collected_quantity', CASE WHEN v_listing.status = 'collected' THEN v_listing.quantity ELSE 0 END,
      'completed_quantity', CASE WHEN v_listing.status = 'completed' THEN v_listing.quantity ELSE 0 END,
      'remaining_quantity', CASE WHEN v_listing.status = 'available' THEN v_listing.quantity ELSE 0 END
    );
  END IF;

  SELECT
    COALESCE(SUM(allocated_quantity) FILTER (WHERE status = 'reserved'), 0),
    COALESCE(SUM(allocated_quantity) FILTER (WHERE status = 'collected'), 0),
    COALESCE(SUM(allocated_quantity) FILTER (WHERE status = 'completed'), 0)
  INTO v_reserved, v_collected, v_completed
  FROM public.split_allocations
  WHERE listing_id = p_listing_id;

  v_remaining := GREATEST(0, v_listing.quantity - (v_reserved + v_collected + v_completed));

  RETURN jsonb_build_object(
    'listing_id', v_listing.id,
    'allocation_mode', 'split',
    'total_quantity', v_listing.quantity,
    'minimum_claim_quantity', COALESCE(v_listing.minimum_claim_quantity, 1),
    'unit', v_listing.unit,
    'reserved_quantity', v_reserved,
    'collected_quantity', v_collected,
    'completed_quantity', v_completed,
    'remaining_quantity', v_remaining
  );
END;
$$;

-- Submit partial collection request
CREATE OR REPLACE FUNCTION public.request_partial_collection(
  p_listing_id UUID,
  p_requested_quantity NUMERIC,
  p_requested_pickup_at TIMESTAMPTZ,
  p_contact_person TEXT,
  p_contact_number TEXT,
  p_transport_available BOOLEAN DEFAULT TRUE,
  p_handling_requirements_accepted BOOLEAN DEFAULT FALSE,
  p_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_listing public.food_listings%ROWTYPE;
  v_summary JSONB;
  v_remaining NUMERIC;
  v_min_claim NUMERIC;
  v_req_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  IF NOT p_handling_requirements_accepted THEN
    RAISE EXCEPTION 'Storage and handling requirements must be accepted.' USING ERRCODE = 'P0001';
  END IF;

  IF p_requested_quantity <= 0 THEN
    RAISE EXCEPTION 'Requested quantity must be positive.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.allocation_mode <> 'split' THEN
    RAISE EXCEPTION 'Partial requests are only supported on split-mode listings.' USING ERRCODE = 'P0001';
  END IF;

  IF v_listing.status <> 'available' OR v_listing.safe_consume_by <= NOW() OR v_listing.pickup_end <= NOW() THEN
    RAISE EXCEPTION 'Listing is unavailable or expired.' USING ERRCODE = 'P0001';
  END IF;

  v_summary := public.get_listing_allocation_summary(p_listing_id);
  v_remaining := (v_summary->>'remaining_quantity')::NUMERIC;
  v_min_claim := COALESCE(v_listing.minimum_claim_quantity, 1);

  IF p_requested_quantity < v_min_claim AND v_remaining >= v_min_claim THEN
    RAISE EXCEPTION 'Minimum claim quantity is % %.', v_min_claim, v_listing.unit USING ERRCODE = 'P0001';
  END IF;

  IF p_requested_quantity > v_remaining THEN
    RAISE EXCEPTION 'Requested quantity (% %) exceeds remaining available quantity (% %).', p_requested_quantity, v_listing.unit, v_remaining, v_listing.unit USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.split_allocation_requests (
    listing_id, collector_id, requested_quantity, unit, requested_pickup_at,
    contact_person, contact_number, transport_available, handling_requirements_accepted,
    message, status, is_demo
  )
  VALUES (
    p_listing_id, v_actor_id, p_requested_quantity, v_listing.unit, p_requested_pickup_at,
    p_contact_person, p_contact_number, p_transport_available, TRUE,
    p_message, 'pending', v_listing.is_demo
  )
  RETURNING id INTO v_req_id;

  INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
  VALUES (
    v_listing.donor_id, 'split_request', 'New Partial Collection Request',
    'A collector requested ' || p_requested_quantity || ' ' || v_listing.unit || ' of "' || v_listing.title || '".',
    v_listing.id, 'listing', 'split-req-' || v_req_id::TEXT, v_listing.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  RETURN jsonb_build_object('request_id', v_req_id, 'status', 'pending');
END;
$$;

-- Atomic partial approval preventing quantity & cross-listing capacity overbooking
CREATE OR REPLACE FUNCTION public.approve_partial_collection(p_request_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_req public.split_allocation_requests%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_prefs public.collector_preferences%ROWTYPE;
  v_donor_org TEXT;
  v_collector_org TEXT;
  v_used NUMERIC := 0;
  v_remaining NUMERIC := 0;
  v_collector_active_load NUMERIC := 0;
  v_alloc_id UUID;
  v_ref TEXT;
  v_pickup_code TEXT;
  v_qr_token TEXT;
  v_alloc_weight NUMERIC;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_req FROM public.split_allocation_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Split allocation request not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_req.listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Food listing not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only listing donor may approve partial allocations.' USING ERRCODE = '42501';
  END IF;

  IF v_listing.allocation_mode <> 'split' THEN
    RAISE EXCEPTION 'Listing is not configured for split allocations.' USING ERRCODE = 'P0001';
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_listing.pickup_end <= NOW() THEN
    UPDATE public.food_listings SET status = 'expired' WHERE id = v_listing.id AND status = 'available';
    RAISE EXCEPTION 'Cannot approve partial allocation: listing has expired.' USING ERRCODE = 'P0001';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'This request is already %.', v_req.status USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(SUM(allocated_quantity), 0) INTO v_used
  FROM public.split_allocations
  WHERE listing_id = v_listing.id AND status IN ('reserved', 'collected', 'completed');

  v_remaining := v_listing.quantity - v_used;
  IF v_req.requested_quantity > v_remaining THEN
    RAISE EXCEPTION 'Cannot approve % %: only % % remaining.', v_req.requested_quantity, v_listing.unit, v_remaining, v_listing.unit USING ERRCODE = '23505';
  END IF;

  -- Enforce collector active capacity across concurrent reserved allocations when units align
  SELECT * INTO v_prefs FROM public.collector_preferences WHERE collector_id = v_req.collector_id;
  IF FOUND AND v_prefs.maximum_collection_capacity IS NOT NULL AND v_prefs.capacity_unit = v_listing.unit THEN
    SELECT
      COALESCE((SELECT SUM(sa.allocated_quantity) FROM public.split_allocations sa WHERE sa.collector_id = v_req.collector_id AND sa.status = 'reserved' AND sa.unit = v_prefs.capacity_unit), 0)
      + COALESCE((SELECT SUM(fl.quantity) FROM public.collections c JOIN public.food_listings fl ON fl.id = c.listing_id WHERE c.collector_id = v_req.collector_id AND c.status = 'reserved' AND fl.unit = v_prefs.capacity_unit), 0)
    INTO v_collector_active_load;

    IF (v_collector_active_load + v_req.requested_quantity) > v_prefs.maximum_collection_capacity THEN
      RAISE EXCEPTION 'Collector capacity exceeded: active reservations (%) + requested (%) > max capacity (% %).',
        v_collector_active_load, v_req.requested_quantity, v_prefs.maximum_collection_capacity, v_prefs.capacity_unit
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_ref := 'ASP-' || TO_CHAR(NOW(), 'YYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_pickup_code := LPAD((FLOOR(RANDOM() * 900000) + 100000)::TEXT, 6, '0');
  v_qr_token := encode(gen_random_bytes(24), 'hex');
  v_alloc_weight := CASE
    WHEN v_listing.weight_kg IS NOT NULL AND v_listing.quantity > 0
      THEN ROUND((v_listing.weight_kg * (v_req.requested_quantity / v_listing.quantity))::NUMERIC, 2)
    ELSE NULL
  END;

  UPDATE public.split_allocation_requests SET status = 'accepted', responded_at = NOW() WHERE id = v_req.id;

  INSERT INTO public.split_allocations (
    listing_id, request_id, donor_id, collector_id, allocated_quantity, unit, allocated_weight_kg,
    collection_reference, pickup_code_hash, pickup_qr_token_hash, pickup_code_expires_at, status, is_demo
  )
  VALUES (
    v_listing.id, v_req.id, v_listing.donor_id, v_req.collector_id, v_req.requested_quantity, v_listing.unit, v_alloc_weight,
    v_ref, encode(sha256(convert_to(v_pickup_code, 'UTF8')), 'hex'), encode(sha256(convert_to(v_qr_token, 'UTF8')), 'hex'),
    v_listing.safe_consume_by, 'reserved', v_listing.is_demo
  )
  RETURNING id INTO v_alloc_id;

  IF (v_remaining - v_req.requested_quantity) <= 0 THEN
    UPDATE public.food_listings SET status = 'reserved' WHERE id = v_listing.id;
    UPDATE public.split_allocation_requests
    SET status = 'rejected', rejection_reason = 'Listing quantity fully allocated.', responded_at = NOW()
    WHERE listing_id = v_listing.id AND id <> v_req.id AND status = 'pending';
  END IF;

  INSERT INTO public.allocation_audit_logs (listing_id, allocation_id, actor_id, action, quantity_delta, metadata)
  VALUES (v_listing.id, v_alloc_id, v_actor_id, 'partial_approved', v_req.requested_quantity, jsonb_build_object('reference', v_ref));

  SELECT organisation_name INTO v_donor_org FROM public.profiles WHERE id = v_listing.donor_id;
  SELECT organisation_name INTO v_collector_org FROM public.profiles WHERE id = v_req.collector_id;

  INSERT INTO public.passport_events (collection_reference, listing_id, event_type, event_title, actor_role, actor_organisation, metadata)
  VALUES (
    v_ref, v_listing.id, 'allocation_reserved',
    'Split Allocation Approved (' || v_req.requested_quantity || ' ' || v_listing.unit || ')',
    'donor', v_donor_org,
    jsonb_build_object('collector_organisation', v_collector_org, 'allocated_quantity', v_req.requested_quantity, 'unit', v_listing.unit)
  );

  INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
  VALUES (
    v_req.collector_id, 'split_approved', 'Partial Allocation Approved',
    'Approved ' || v_req.requested_quantity || ' ' || v_listing.unit || ' of "' || v_listing.title || '". Ref: ' || v_ref || ' | Code: ' || v_pickup_code,
    v_listing.id, 'listing', 'split-app-' || v_req.id::TEXT, v_listing.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  RETURN jsonb_build_object(
    'allocation_id', v_alloc_id,
    'collection_reference', v_ref,
    'pickup_code', v_pickup_code,
    'pickup_qr_token', v_qr_token,
    'allocated_quantity', v_req.requested_quantity,
    'remaining_quantity', GREATEST(0, v_remaining - v_req.requested_quantity)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_partial_reservation(
  p_allocation_id UUID,
  p_reason TEXT DEFAULT 'Cancelled before pickup'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_alloc public.split_allocations%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_alloc FROM public.split_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Split allocation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_alloc.donor_id AND v_actor_id <> v_alloc.collector_id THEN
    RAISE EXCEPTION 'Unauthorised.' USING ERRCODE = '42501';
  END IF;

  IF v_alloc.status <> 'reserved' THEN
    RAISE EXCEPTION 'Only reserved allocations may be cancelled.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_alloc.listing_id FOR UPDATE;

  UPDATE public.split_allocations SET status = 'cancelled', condition_notes = p_reason WHERE id = v_alloc.id;
  UPDATE public.split_allocation_requests SET status = 'cancelled', rejection_reason = p_reason WHERE id = v_alloc.request_id;

  IF v_listing.safe_consume_by > NOW() AND v_listing.pickup_end > NOW() AND v_listing.status = 'reserved' THEN
    UPDATE public.food_listings SET status = 'available' WHERE id = v_listing.id;
  END IF;

  INSERT INTO public.allocation_audit_logs (listing_id, allocation_id, actor_id, action, quantity_delta, metadata)
  VALUES (v_listing.id, v_alloc.id, v_actor_id, 'partial_cancelled', -v_alloc.allocated_quantity, jsonb_build_object('reason', p_reason));

  RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'cancelled');
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_partial_pickup(
  p_allocation_id UUID,
  p_pickup_code TEXT DEFAULT NULL,
  p_pickup_qr_token TEXT DEFAULT NULL,
  p_actual_collected_quantity NUMERIC DEFAULT NULL,
  p_actual_collected_weight_kg NUMERIC DEFAULT NULL,
  p_condition_notes TEXT DEFAULT NULL,
  p_reject_at_pickup BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_alloc public.split_allocations%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_code_ok BOOLEAN := FALSE;
  v_token_ok BOOLEAN := FALSE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_alloc FROM public.split_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Split allocation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_alloc.donor_id AND v_actor_id <> v_alloc.collector_id THEN
    RAISE EXCEPTION 'Unauthorised.' USING ERRCODE = '42501';
  END IF;

  IF v_alloc.status = 'collected' THEN
    RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'collected', 'idempotent', TRUE);
  END IF;

  IF v_alloc.status <> 'reserved' THEN
    RAISE EXCEPTION 'Pickup cannot be confirmed in status %.', v_alloc.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_alloc.listing_id FOR UPDATE;

  IF p_reject_at_pickup THEN
    UPDATE public.split_allocations
    SET status = 'rejected_at_pickup', condition_notes = COALESCE(p_condition_notes, 'Rejected at pickup inspection'),
        pickup_confirmed_by = v_actor_id, pickup_confirmed_at = NOW()
    WHERE id = v_alloc.id;
    RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'rejected_at_pickup');
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_alloc.pickup_code_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  IF v_actor_id = v_alloc.collector_id THEN
    IF v_alloc.pickup_code_attempts >= 5 THEN
      RAISE EXCEPTION 'Pickup verification locked after 5 failed attempts.' USING ERRCODE = 'P0001';
    END IF;

    v_code_ok := p_pickup_code IS NOT NULL AND encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') = v_alloc.pickup_code_hash;
    v_token_ok := p_pickup_qr_token IS NOT NULL AND encode(sha256(convert_to(TRIM(p_pickup_qr_token), 'UTF8')), 'hex') = v_alloc.pickup_qr_token_hash;

    IF NOT v_code_ok AND NOT v_token_ok THEN
      UPDATE public.split_allocations SET pickup_code_attempts = pickup_code_attempts + 1 WHERE id = v_alloc.id;
      RAISE EXCEPTION 'Invalid pickup code or QR verification token.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.split_allocations
  SET status = 'collected',
      pickup_confirmed_at = NOW(),
      pickup_confirmed_by = v_actor_id,
      actual_collected_quantity = COALESCE(p_actual_collected_quantity, v_alloc.allocated_quantity),
      actual_collected_weight_kg = COALESCE(p_actual_collected_weight_kg, v_alloc.allocated_weight_kg),
      condition_notes = p_condition_notes
  WHERE id = v_alloc.id;

  INSERT INTO public.passport_events (collection_reference, listing_id, event_type, event_title, actor_role, metadata)
  VALUES (v_alloc.collection_reference, v_listing.id, 'pickup_confirmed', 'Pickup Verified', 'collector', jsonb_build_object('collected_quantity', COALESCE(p_actual_collected_quantity, v_alloc.allocated_quantity)));

  RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'collected', 'idempotent', FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_partial_redistribution(
  p_allocation_id UUID,
  p_actual_redistributed_weight_kg NUMERIC DEFAULT NULL,
  p_actual_meals_served INTEGER DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_alloc public.split_allocations%ROWTYPE;
  v_open_count INTEGER := 0;
  v_completed_qty NUMERIC := 0;
  v_total_qty NUMERIC := 0;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_alloc FROM public.split_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Split allocation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_alloc.collector_id THEN
    RAISE EXCEPTION 'Unauthorised: only assigned collector may confirm redistribution.' USING ERRCODE = '42501';
  END IF;

  IF v_alloc.status = 'completed' THEN
    RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'completed', 'idempotent', TRUE);
  END IF;

  IF v_alloc.status <> 'collected' THEN
    RAISE EXCEPTION 'Pickup must be confirmed before redistribution.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.split_allocations
  SET status = 'completed',
      actual_redistributed_weight_kg = COALESCE(p_actual_redistributed_weight_kg, v_alloc.actual_collected_weight_kg),
      actual_meals_served = p_actual_meals_served,
      condition_notes = COALESCE(p_notes, v_alloc.condition_notes),
      redistribution_confirmed_at = NOW()
  WHERE id = v_alloc.id;

  SELECT COUNT(*) INTO v_open_count
  FROM public.split_allocations
  WHERE listing_id = v_alloc.listing_id AND status IN ('reserved', 'collected');

  SELECT COALESCE(SUM(allocated_quantity), 0) INTO v_completed_qty
  FROM public.split_allocations
  WHERE listing_id = v_alloc.listing_id AND status = 'completed';

  SELECT quantity INTO v_total_qty FROM public.food_listings WHERE id = v_alloc.listing_id;

  IF v_open_count = 0 AND v_completed_qty >= v_total_qty THEN
    UPDATE public.food_listings SET status = 'completed' WHERE id = v_alloc.listing_id;
  END IF;

  INSERT INTO public.passport_events (collection_reference, listing_id, event_type, event_title, actor_role, metadata)
  VALUES (
    v_alloc.collection_reference, v_alloc.listing_id, 'redistribution_completed',
    'Community Redistribution Confirmed', 'collector',
    jsonb_build_object('meals_served', p_actual_meals_served, 'weight_kg', COALESCE(p_actual_redistributed_weight_kg, v_alloc.actual_collected_weight_kg))
  );

  RETURN jsonb_build_object('allocation_id', v_alloc.id, 'status', 'completed', 'idempotent', FALSE);
END;
$$;

-- Public-safe Food Passport Lookup (NO secret tokens, NO PII)
CREATE OR REPLACE FUNCTION public.get_public_food_passport(p_reference TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_col public.collections%ROWTYPE;
  v_split public.split_allocations%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_donor_org TEXT;
  v_collector_org TEXT;
  v_events JSONB;
BEGIN
  SELECT * INTO v_col FROM public.collections WHERE collection_reference = p_reference;
  IF FOUND THEN
    SELECT * INTO v_listing FROM public.food_listings WHERE id = v_col.listing_id;
    SELECT organisation_name INTO v_donor_org FROM public.profiles WHERE id = v_col.donor_id;
    SELECT organisation_name INTO v_collector_org FROM public.profiles WHERE id = v_col.collector_id;
    SELECT COALESCE(jsonb_agg(row_to_json(e) ORDER BY e.occurred_at), '[]'::jsonb)
      INTO v_events FROM public.passport_events e WHERE e.collection_reference = p_reference;

    RETURN jsonb_build_object(
      'collection_reference', v_col.collection_reference,
      'mode', 'whole',
      'food_title', v_listing.title,
      'category', v_listing.category,
      'dietary_type', v_listing.dietary_type,
      'original_quantity', v_listing.quantity,
      'allocated_quantity', v_listing.quantity,
      'unit', v_listing.unit,
      'prepared_at', v_listing.prepared_at,
      'safe_consume_by', v_listing.safe_consume_by,
      'storage_conditions', v_listing.storage_conditions,
      'allergens', v_listing.allergens,
      'donor_organisation', v_donor_org,
      'collector_organisation', v_collector_org,
      'city', v_listing.city,
      'status', v_col.status,
      'pickup_confirmed_at', v_col.pickup_confirmed_at,
      'redistribution_confirmed_at', v_col.redistribution_confirmed_at,
      'verified_weight_kg', COALESCE(v_col.actual_redistributed_weight_kg, v_col.actual_collected_weight_kg),
      'actual_meals_served', v_col.actual_meals_served,
      'events', v_events
    );
  END IF;

  SELECT * INTO v_split FROM public.split_allocations WHERE collection_reference = p_reference;
  IF FOUND THEN
    SELECT * INTO v_listing FROM public.food_listings WHERE id = v_split.listing_id;
    SELECT organisation_name INTO v_donor_org FROM public.profiles WHERE id = v_split.donor_id;
    SELECT organisation_name INTO v_collector_org FROM public.profiles WHERE id = v_split.collector_id;
    SELECT COALESCE(jsonb_agg(row_to_json(e) ORDER BY e.occurred_at), '[]'::jsonb)
      INTO v_events FROM public.passport_events e WHERE e.collection_reference = p_reference;

    RETURN jsonb_build_object(
      'collection_reference', v_split.collection_reference,
      'mode', 'split',
      'food_title', v_listing.title,
      'category', v_listing.category,
      'dietary_type', v_listing.dietary_type,
      'original_quantity', v_listing.quantity,
      'allocated_quantity', v_split.allocated_quantity,
      'unit', v_split.unit,
      'prepared_at', v_listing.prepared_at,
      'safe_consume_by', v_listing.safe_consume_by,
      'storage_conditions', v_listing.storage_conditions,
      'allergens', v_listing.allergens,
      'donor_organisation', v_donor_org,
      'collector_organisation', v_collector_org,
      'city', v_listing.city,
      'status', v_split.status,
      'pickup_confirmed_at', v_split.pickup_confirmed_at,
      'redistribution_confirmed_at', v_split.redistribution_confirmed_at,
      'verified_weight_kg', COALESCE(v_split.actual_redistributed_weight_kg, v_split.actual_collected_weight_kg),
      'actual_meals_served', v_split.actual_meals_served,
      'events', v_events
    );
  END IF;

  RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_listing_allocation_summary(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_partial_collection(UUID, NUMERIC, TIMESTAMPTZ, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_partial_collection(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_partial_reservation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_partial_pickup(UUID, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_partial_redistribution(UUID, NUMERIC, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_food_passport(TEXT) TO authenticated, anon;

