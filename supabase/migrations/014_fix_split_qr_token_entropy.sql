-- AnnaSetu Migration 014 (Hotfix):
-- Replace pgcrypto gen_random_bytes() (located in extensions schema on Supabase) with
-- built-in PostgreSQL CSPRNG gen_random_uuid() entropy inside SECURITY DEFINER split RPCs.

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

  IF EXISTS (
    SELECT 1 FROM public.collections
    WHERE listing_id = v_listing.id AND status IN ('reserved', 'collected', 'completed')
  ) THEN
    RAISE EXCEPTION 'Listing already has an active whole-listing reservation.' USING ERRCODE = '23505';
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
  v_qr_token := REPLACE(gen_random_uuid()::TEXT || gen_random_uuid()::TEXT, '-', '');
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
  v_new_qr_token := REPLACE(gen_random_uuid()::TEXT || gen_random_uuid()::TEXT, '-', '');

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

