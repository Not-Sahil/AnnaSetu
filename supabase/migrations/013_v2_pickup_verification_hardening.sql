-- AnnaSetu Migration 013 (v2 Security Hardening):
-- 1. Fix pickup verification attempt-counter rollback in confirm_collection_pickup() & confirm_partial_pickup()
--    by returning structured JSONB failures on invalid code / lockout so PostgreSQL commits pickup_code_attempts.
-- 2. Add donor-authorised pickup code reissue / recovery RPCs with audit logging & previous-code invalidation.
-- 3. Lock allocation_mode & critical fields once split allocations or collections exist.
-- 4. Restore missing service_role & authenticated schema grants for tables/functions added in 010-012.

-- =====================================================================
-- 1. EXPLICIT TABLE, SEQUENCE & ROUTINE GRANTS (fixes 42501 on 010/011)
-- =====================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.verification_documents TO authenticated;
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
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT SELECT ON public.csr_contributions TO authenticated;

GRANT EXECUTE ON FUNCTION public.claim_transport_task(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_verification_status(UUID, TEXT, TEXT) TO authenticated;

-- =====================================================================
-- 2. HARDEN guard_listing_lifecycle() AGAINST ALLOCATION_MODE TAMPERING
-- =====================================================================
CREATE OR REPLACE FUNCTION public.guard_listing_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_has_active_splits BOOLEAN := FALSE;
  v_has_active_whole BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NOT NULL
     AND current_setting('role', true) <> 'service_role'
     AND current_setting('annasetu.trusted_rpc', true) IS DISTINCT FROM '1' THEN
    IF NEW.status IN ('reserved', 'collected', 'completed') AND NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'Listing status transitions to % must be performed via authorised transactional functions.', NEW.status;
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.split_allocations
      WHERE listing_id = OLD.id AND status IN ('reserved', 'collected', 'completed')
    ) INTO v_has_active_splits;

    SELECT EXISTS (
      SELECT 1 FROM public.collections
      WHERE listing_id = OLD.id AND status IN ('reserved', 'collected', 'completed')
    ) INTO v_has_active_whole;

    IF NEW.allocation_mode IS DISTINCT FROM OLD.allocation_mode
       AND (v_has_active_splits OR v_has_active_whole OR OLD.status IN ('reserved', 'collected', 'completed')) THEN
      RAISE EXCEPTION 'Cannot change allocation_mode once reservations or active allocations exist.';
    END IF;

    IF OLD.status IN ('reserved', 'collected', 'completed') OR v_has_active_splits THEN
      IF NEW.title <> OLD.title
        OR NEW.category <> OLD.category
        OR NEW.dietary_type <> OLD.dietary_type
        OR NEW.quantity <> OLD.quantity
        OR NEW.unit <> OLD.unit
        OR NEW.safe_consume_by <> OLD.safe_consume_by
        OR NEW.prepared_at <> OLD.prepared_at THEN
        RAISE EXCEPTION 'Cannot edit critical food details while active reservations or allocations exist.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- =====================================================================
-- 3. HARDEN approve_partial_collection() AGAINST CROSS-MODE CONFLICT
-- =====================================================================
-- Ensure split allocations cannot co-exist with whole-listing collections even if somehow present
CREATE OR REPLACE FUNCTION public.is_listing_without_whole_collection(p_listing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.collections
    WHERE listing_id = p_listing_id AND status IN ('reserved', 'collected', 'completed')
  );
$$;

-- =====================================================================
-- 4. FIX WHOLE-LISTING confirm_collection_pickup() ATTEMPT PERSISTENCE
-- =====================================================================
CREATE OR REPLACE FUNCTION public.confirm_collection_pickup(
  p_collection_id UUID,
  p_pickup_code TEXT DEFAULT NULL,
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
  v_col public.collections%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_new_attempts INTEGER;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Verify participant authorisation BEFORE touching attempts
  IF v_actor_id <> v_col.donor_id AND v_actor_id <> v_col.collector_id THEN
    RAISE EXCEPTION 'Unauthorised: only participating donor or collector may confirm pickup.' USING ERRCODE = '42501';
  END IF;

  IF v_col.status = 'collected' THEN
    RETURN jsonb_build_object(
      'collection_id', v_col.id,
      'status', 'collected',
      'verified', TRUE,
      'idempotent', TRUE
    );
  END IF;

  IF v_col.status <> 'reserved' THEN
    RAISE EXCEPTION 'Pickup cannot be confirmed when collection status is %.', v_col.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_col.listing_id FOR UPDATE;

  IF p_reject_at_pickup THEN
    UPDATE public.collections
    SET status = 'rejected_at_pickup',
        condition_notes = COALESCE(p_condition_notes, 'Rejected during physical inspection at pickup.'),
        pickup_confirmed_by = v_actor_id,
        pickup_confirmed_at = NOW()
    WHERE id = v_col.id;

    UPDATE public.food_listings SET status = 'cancelled' WHERE id = v_col.listing_id;

    INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
    VALUES (
      v_col.donor_id, 'pickup_rejected', 'Pickup Rejected During Inspection',
      'Collection ' || v_col.collection_reference || ' was rejected at pickup due to condition/storage concerns.',
      v_col.listing_id, 'listing', 'pickup-rejected-' || v_col.id::TEXT, v_col.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

    RETURN jsonb_build_object(
      'collection_id', v_col.id,
      'status', 'rejected_at_pickup',
      'verified', TRUE
    );
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_col.pickup_code_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  IF v_actor_id = v_col.collector_id THEN
    -- Check active lockout BEFORE validating code (correct code cannot bypass lockout)
    IF v_col.pickup_code_attempts >= 5 THEN
      RETURN jsonb_build_object(
        'collection_id', v_col.id,
        'verified', FALSE,
        'locked', TRUE,
        'status', 'locked',
        'attempts_used', v_col.pickup_code_attempts,
        'attempts_remaining', 0,
        'error', 'Too many invalid pickup code attempts (5/5). Ask the donor to reissue a new pickup code or confirm handover directly.'
      );
    END IF;

    IF p_pickup_code IS NULL OR encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') <> v_col.pickup_code_hash THEN
      v_new_attempts := v_col.pickup_code_attempts + 1;
      UPDATE public.collections
      SET pickup_code_attempts = v_new_attempts
      WHERE id = v_col.id;

      INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
      VALUES (
        v_actor_id,
        'pickup_code_failed_attempt',
        'collection',
        v_col.id,
        jsonb_build_object('reference', v_col.collection_reference, 'attempt_number', v_new_attempts, 'locked', (v_new_attempts >= 5))
      );

      RETURN jsonb_build_object(
        'collection_id', v_col.id,
        'verified', FALSE,
        'locked', (v_new_attempts >= 5),
        'status', CASE WHEN v_new_attempts >= 5 THEN 'locked' ELSE 'verification_failed' END,
        'attempts_used', v_new_attempts,
        'attempts_remaining', GREATEST(0, 5 - v_new_attempts),
        'error', CASE
          WHEN v_new_attempts >= 5 THEN 'Maximum pickup verification attempts reached (5/5). Verification locked; ask the donor to reissue a new pickup code.'
          ELSE 'Invalid one-time pickup code (' || (5 - v_new_attempts) || ' attempts remaining).'
        END
      );
    END IF;
  END IF;

  UPDATE public.collections
  SET status = 'collected',
      pickup_confirmed_at = NOW(),
      pickup_confirmed_by = v_actor_id,
      actual_collected_quantity = COALESCE(p_actual_collected_quantity, v_listing.quantity),
      actual_collected_weight_kg = COALESCE(p_actual_collected_weight_kg, v_listing.weight_kg),
      condition_notes = p_condition_notes
  WHERE id = v_col.id;

  UPDATE public.food_listings SET status = 'collected' WHERE id = v_col.listing_id;

  INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
  VALUES
    (v_col.donor_id, 'pickup_confirmed', 'Pickup Confirmed', 'Food pickup confirmed for ' || v_col.collection_reference || '.', v_col.listing_id, 'listing', 'pickup-donor-' || v_col.id::TEXT, v_col.is_demo),
    (v_col.collector_id, 'pickup_confirmed', 'Pickup Recorded', 'Pickup recorded for ' || v_col.collection_reference || '. Please confirm redistribution once distributed.', v_col.listing_id, 'listing', 'pickup-collector-' || v_col.id::TEXT, v_col.is_demo)
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_actor_id, 'pickup_confirmed', 'collection', v_col.id, jsonb_build_object('reference', v_col.collection_reference));

  RETURN jsonb_build_object(
    'collection_id', v_col.id,
    'status', 'collected',
    'verified', TRUE,
    'idempotent', FALSE
  );
END;
$$;

-- =====================================================================
-- 5. FIX SPLIT-ALLOCATION confirm_partial_pickup() ATTEMPT PERSISTENCE
-- =====================================================================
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
  v_new_attempts INTEGER;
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
    RETURN jsonb_build_object(
      'allocation_id', v_alloc.id,
      'status', 'collected',
      'verified', TRUE,
      'idempotent', TRUE
    );
  END IF;

  IF v_alloc.status <> 'reserved' THEN
    RAISE EXCEPTION 'Pickup cannot be confirmed in status %.', v_alloc.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_alloc.listing_id FOR UPDATE;

  IF p_reject_at_pickup THEN
    UPDATE public.split_allocations
    SET status = 'rejected_at_pickup',
        condition_notes = COALESCE(p_condition_notes, 'Rejected at pickup inspection'),
        pickup_confirmed_by = v_actor_id,
        pickup_confirmed_at = NOW()
    WHERE id = v_alloc.id;
    RETURN jsonb_build_object(
      'allocation_id', v_alloc.id,
      'status', 'rejected_at_pickup',
      'verified', TRUE
    );
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_alloc.pickup_code_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  IF v_actor_id = v_alloc.collector_id THEN
    IF v_alloc.pickup_code_attempts >= 5 THEN
      RETURN jsonb_build_object(
        'allocation_id', v_alloc.id,
        'verified', FALSE,
        'locked', TRUE,
        'status', 'locked',
        'attempts_used', v_alloc.pickup_code_attempts,
        'attempts_remaining', 0,
        'error', 'Pickup verification locked after 5 failed attempts. Ask the donor to reissue pickup credentials or confirm handover.'
      );
    END IF;

    v_code_ok := p_pickup_code IS NOT NULL AND encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') = v_alloc.pickup_code_hash;
    v_token_ok := p_pickup_qr_token IS NOT NULL AND encode(sha256(convert_to(TRIM(p_pickup_qr_token), 'UTF8')), 'hex') = v_alloc.pickup_qr_token_hash;

    IF NOT v_code_ok AND NOT v_token_ok THEN
      v_new_attempts := v_alloc.pickup_code_attempts + 1;
      UPDATE public.split_allocations
      SET pickup_code_attempts = v_new_attempts
      WHERE id = v_alloc.id;

      INSERT INTO public.allocation_audit_logs (listing_id, allocation_id, actor_id, action, quantity_delta, metadata)
      VALUES (
        v_listing.id, v_alloc.id, v_actor_id, 'pickup_code_failed_attempt', 0,
        jsonb_build_object('reference', v_alloc.collection_reference, 'attempt_number', v_new_attempts, 'locked', (v_new_attempts >= 5))
      );

      RETURN jsonb_build_object(
        'allocation_id', v_alloc.id,
        'verified', FALSE,
        'locked', (v_new_attempts >= 5),
        'status', CASE WHEN v_new_attempts >= 5 THEN 'locked' ELSE 'verification_failed' END,
        'attempts_used', v_new_attempts,
        'attempts_remaining', GREATEST(0, 5 - v_new_attempts),
        'error', CASE
          WHEN v_new_attempts >= 5 THEN 'Maximum verification attempts reached (5/5). Locked until donor reissues pickup credentials.'
          ELSE 'Invalid pickup code or QR verification token (' || (5 - v_new_attempts) || ' attempts remaining).'
        END
      );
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

  RETURN jsonb_build_object(
    'allocation_id', v_alloc.id,
    'status', 'collected',
    'verified', TRUE,
    'idempotent', FALSE
  );
END;
$$;

-- =====================================================================
-- 6. DONOR-AUTHORISED PICKUP CODE REISSUE / RECOVERY RPCS
-- =====================================================================
CREATE OR REPLACE FUNCTION public.reissue_collection_pickup_code(p_collection_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_col public.collections%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_new_code TEXT;
  v_new_hash TEXT;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_col.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only the listing donor may reissue pickup codes.' USING ERRCODE = '42501';
  END IF;

  IF v_col.status <> 'reserved' THEN
    RAISE EXCEPTION 'Pickup code can only be reissued while collection is reserved.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_col.listing_id FOR UPDATE;
  IF v_listing.safe_consume_by <= NOW() THEN
    RAISE EXCEPTION 'Cannot reissue pickup code for an expired food listing.' USING ERRCODE = 'P0001';
  END IF;

  v_new_code := LPAD((FLOOR(RANDOM() * 900000) + 100000)::TEXT, 6, '0');
  v_new_hash := encode(sha256(convert_to(v_new_code, 'UTF8')), 'hex');

  UPDATE public.collections
  SET pickup_code_hash = v_new_hash,
      pickup_code_attempts = 0,
      pickup_code_expires_at = v_listing.safe_consume_by
  WHERE id = v_col.id;

  -- Record safe audit event (NEVER store plaintext codes or hashes)
  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_actor_id,
    'pickup_code_reissued',
    'collection',
    v_col.id,
    jsonb_build_object('reference', v_col.collection_reference, 'previous_attempts_cleared', v_col.pickup_code_attempts)
  );

  INSERT INTO public.notifications (
    user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo
  )
  VALUES (
    v_col.collector_id,
    'pickup_code_reissued',
    'Pickup Code Reissued',
    'Donor reissued a fresh one-time pickup code for ' || v_col.collection_reference || '. Previous codes are now invalid.',
    v_col.listing_id,
    'listing',
    'reissue-' || v_col.id::TEXT || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT,
    v_col.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  RETURN jsonb_build_object(
    'collection_id', v_col.id,
    'collection_reference', v_col.collection_reference,
    'pickup_code', v_new_code,
    'expires_at', v_listing.safe_consume_by,
    'attempts_reset', TRUE
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reissue_partial_pickup_credentials(p_allocation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_alloc public.split_allocations%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_new_code TEXT;
  v_new_qr_token TEXT;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_alloc FROM public.split_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Split allocation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_alloc.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only the listing donor may reissue split pickup credentials.' USING ERRCODE = '42501';
  END IF;

  IF v_alloc.status <> 'reserved' THEN
    RAISE EXCEPTION 'Credentials can only be reissued while allocation is reserved.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_alloc.listing_id FOR UPDATE;
  IF v_listing.safe_consume_by <= NOW() THEN
    RAISE EXCEPTION 'Cannot reissue credentials for an expired food listing.' USING ERRCODE = 'P0001';
  END IF;

  v_new_code := LPAD((FLOOR(RANDOM() * 900000) + 100000)::TEXT, 6, '0');
  v_new_qr_token := encode(gen_random_bytes(24), 'hex');

  UPDATE public.split_allocations
  SET pickup_code_hash = encode(sha256(convert_to(v_new_code, 'UTF8')), 'hex'),
      pickup_qr_token_hash = encode(sha256(convert_to(v_new_qr_token, 'UTF8')), 'hex'),
      pickup_code_attempts = 0,
      pickup_code_expires_at = v_listing.safe_consume_by
  WHERE id = v_alloc.id;

  INSERT INTO public.allocation_audit_logs (listing_id, allocation_id, actor_id, action, quantity_delta, metadata)
  VALUES (
    v_listing.id, v_alloc.id, v_actor_id, 'pickup_credentials_reissued', 0,
    jsonb_build_object('reference', v_alloc.collection_reference, 'previous_attempts_cleared', v_alloc.pickup_code_attempts)
  );

  INSERT INTO public.passport_events (collection_reference, listing_id, event_type, event_title, actor_role, metadata)
  VALUES (
    v_alloc.collection_reference, v_listing.id, 'pickup_credentials_reissued',
    'Pickup Verification Credentials Reissued', 'donor',
    jsonb_build_object('previous_attempts_cleared', v_alloc.pickup_code_attempts)
  );

  RETURN jsonb_build_object(
    'allocation_id', v_alloc.id,
    'collection_reference', v_alloc.collection_reference,
    'pickup_code', v_new_code,
    'pickup_qr_token', v_new_qr_token,
    'expires_at', v_listing.safe_consume_by,
    'attempts_reset', TRUE
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reissue_collection_pickup_code(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reissue_partial_pickup_credentials(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_collection_pickup(UUID, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_partial_pickup(UUID, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_listing_without_whole_collection(UUID) TO authenticated;

-- =====================================================================
-- 7. HARDEN VERIFICATION DOCUMENTS & USER REPORTS RLS POLICIES
--    Prevent ordinary users from self-approving review_status / status.
-- =====================================================================
DROP POLICY IF EXISTS "verif_docs_owner_or_admin" ON public.verification_documents;
CREATE POLICY "verif_docs_select_owner_or_admin"
  ON public.verification_documents FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );
CREATE POLICY "verif_docs_insert_owner_pending"
  ON public.verification_documents FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND review_status = 'pending_review');
CREATE POLICY "verif_docs_update_admin_only"
  ON public.verification_documents FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "reports_owner_or_admin" ON public.user_reports;
CREATE POLICY "reports_select_owner_or_admin"
  ON public.user_reports FOR SELECT TO authenticated
  USING (
    reporter_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );
CREATE POLICY "reports_insert_owner_open"
  ON public.user_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid() AND status = 'open');
CREATE POLICY "reports_update_admin_only"
  ON public.user_reports FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

