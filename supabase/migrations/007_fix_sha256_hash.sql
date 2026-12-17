-- AnnaSetu Migration 007: Use built-in pg_catalog.sha256 instead of extensions.digest
-- Fixes "function digest(text, unknown) does not exist" in Supabase SECURITY DEFINER RPCs.

CREATE OR REPLACE FUNCTION public.approve_collection_request(p_request_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_req public.collection_requests%ROWTYPE;
  v_listing public.food_listings%ROWTYPE;
  v_collection_id UUID;
  v_collection_ref TEXT;
  v_pickup_code TEXT;
  v_pickup_code_hash TEXT;
  v_competing RECORD;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_req
  FROM public.collection_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection request not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_listing
  FROM public.food_listings
  WHERE id = v_req.listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Food listing not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only the listing donor may approve requests.' USING ERRCODE = '42501';
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_listing.pickup_end <= NOW() THEN
    UPDATE public.food_listings SET status = 'expired' WHERE id = v_listing.id AND status = 'available';
    RAISE EXCEPTION 'Cannot approve request: this food listing has expired or its pickup window has closed.' USING ERRCODE = 'P0001';
  END IF;

  IF v_listing.status <> 'available' THEN
    RAISE EXCEPTION 'This food listing is already % and cannot be double-booked.', v_listing.status USING ERRCODE = '23505';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'This collection request is already %.', v_req.status USING ERRCODE = 'P0001';
  END IF;

  IF v_req.requested_pickup_at > v_listing.safe_consume_by THEN
    RAISE EXCEPTION 'Requested pickup time exceeds the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  v_collection_ref := 'AS-' || TO_CHAR(NOW(), 'YYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_pickup_code := LPAD((FLOOR(RANDOM() * 900000) + 100000)::TEXT, 6, '0');
  v_pickup_code_hash := encode(sha256(convert_to(v_pickup_code, 'UTF8')), 'hex');

  UPDATE public.collection_requests
  SET status = 'accepted',
      responded_at = NOW()
  WHERE id = v_req.id;

  UPDATE public.food_listings
  SET status = 'reserved'
  WHERE id = v_listing.id;

  INSERT INTO public.collections (
    listing_id, request_id, donor_id, collector_id, collection_reference,
    pickup_code_hash, pickup_code_expires_at, status, is_demo
  )
  VALUES (
    v_listing.id, v_req.id, v_listing.donor_id, v_req.collector_id, v_collection_ref,
    v_pickup_code_hash, v_listing.safe_consume_by, 'reserved', v_listing.is_demo
  )
  RETURNING id INTO v_collection_id;

  INSERT INTO public.notifications (
    user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo
  )
  VALUES (
    v_req.collector_id,
    'request_approved',
    'Collection Request Approved',
    'Your request for "' || v_listing.title || '" was approved. Reference: ' || v_collection_ref || ' | Pickup Code: ' || v_pickup_code,
    v_listing.id,
    'listing',
    'approved-' || v_req.id::TEXT,
    v_listing.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  FOR v_competing IN
    UPDATE public.collection_requests
    SET status = 'rejected',
        rejection_reason = 'Listing was reserved for another collector organisation.',
        responded_at = NOW()
    WHERE listing_id = v_listing.id
      AND id <> v_req.id
      AND status = 'pending'
    RETURNING id, collector_id
  LOOP
    INSERT INTO public.notifications (
      user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo
    )
    VALUES (
      v_competing.collector_id,
      'request_rejected',
      'Listing Reserved by Another Organisation',
      '"' || v_listing.title || '" has been reserved by another collector.',
      v_listing.id,
      'listing',
      'rejected-' || v_competing.id::TEXT,
      v_listing.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
  END LOOP;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_actor_id,
    'collection_approved',
    'collection',
    v_collection_id,
    jsonb_build_object('listing_id', v_listing.id, 'request_id', v_req.id, 'collection_reference', v_collection_ref)
  );

  RETURN jsonb_build_object(
    'collection_id', v_collection_id,
    'collection_reference', v_collection_ref,
    'pickup_code', v_pickup_code,
    'status', 'reserved'
  );
END;
$$;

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
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_col.donor_id AND v_actor_id <> v_col.collector_id THEN
    RAISE EXCEPTION 'Unauthorised: only participating donor or collector may confirm pickup.' USING ERRCODE = '42501';
  END IF;

  IF v_col.status = 'collected' THEN
    RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'collected', 'idempotent', TRUE);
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
      v_col.donor_id,
      'pickup_rejected',
      'Pickup Rejected During Inspection',
      'Collection ' || v_col.collection_reference || ' was rejected at pickup due to condition/storage concerns.',
      v_col.listing_id,
      'listing',
      'pickup-rejected-' || v_col.id::TEXT,
      v_col.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

    RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'rejected_at_pickup');
  END IF;

  IF v_listing.safe_consume_by <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  IF v_actor_id = v_col.collector_id AND (p_pickup_code IS NULL OR encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') <> v_col.pickup_code_hash) THEN
    RAISE EXCEPTION 'Invalid one-time pickup code.' USING ERRCODE = 'P0001';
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

  RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'collected', 'idempotent', FALSE);
END;
$$;

