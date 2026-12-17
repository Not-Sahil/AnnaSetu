-- AnnaSetu Migration 003: Atomic Booking RPCs, Pickup/Redistribution Confirmation,
-- Expiry Processing, Aggregated Impact Views, and Demo Reset.

-- 1. Auto-create profile on Supabase Auth signup (always defaults verification_status = 'unverified')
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
  IF v_role NOT IN ('donor', 'collector') THEN
    v_role := 'donor';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    organisation_name,
    role,
    organisation_type,
    phone,
    address,
    city,
    postal_code,
    latitude,
    longitude,
    registration_details,
    verification_status,
    is_demo
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'AnnaSetu User'),
    COALESCE(NEW.raw_user_meta_data->>'organisation_name', 'Community Partner'),
    v_role,
    COALESCE(NEW.raw_user_meta_data->>'organisation_type', CASE WHEN v_role = 'donor' THEN 'Restaurant' ELSE 'NGO' END),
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
    INSERT INTO public.collector_preferences (collector_id)
    VALUES (NEW.id)
    ON CONFLICT (collector_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Internal helper: evaluate and award verified achievements only after completed donations
CREATE OR REPLACE FUNCTION public.evaluate_user_achievements(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_completed_count INTEGER;
  v_total_kg NUMERIC;
  v_ach RECORD;
BEGIN
  SELECT
    COUNT(*),
    COALESCE(SUM(COALESCE(actual_redistributed_weight_kg, actual_collected_weight_kg, 0)), 0)
  INTO v_completed_count, v_total_kg
  FROM public.collections
  WHERE status = 'completed'
    AND (donor_id = p_user_id OR collector_id = p_user_id);

  FOR v_ach IN SELECT * FROM public.achievements LOOP
    IF (v_ach.qualification_type = 'completed_count' AND v_completed_count >= v_ach.qualification_threshold)
       OR (v_ach.qualification_type = 'kg_rescued' AND v_total_kg >= v_ach.qualification_threshold) THEN
      INSERT INTO public.user_achievements (user_id, achievement_id)
      VALUES (p_user_id, v_ach.id)
      ON CONFLICT (user_id, achievement_id) DO NOTHING;

      IF FOUND THEN
        INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key)
        VALUES (
          p_user_id,
          'achievement_unlocked',
          'Achievement Unlocked: ' || v_ach.name,
          v_ach.description,
          v_ach.id,
          'achievement',
          'achievement-' || v_ach.id::text || '-' || p_user_id::text
        )
        ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
      END IF;
    END IF;
  END LOOP;
END;
$$;

-- 3. ATOMIC BOOKING RPC: approve_collection_request
-- Prevents double-booking via row-level lock (FOR UPDATE) + unique partial index.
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
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  -- Load the target request
  SELECT * INTO v_req
  FROM public.collection_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection request not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Lock the parent listing row to serialize concurrent approvals
  SELECT * INTO v_listing
  FROM public.food_listings
  WHERE id = v_req.listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Food listing not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Verify ownership
  IF v_listing.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only the listing donor may approve requests.' USING ERRCODE = '42501';
  END IF;

  -- Check expiry first
  IF v_listing.safe_consume_by <= NOW() OR v_listing.pickup_end <= NOW() THEN
    UPDATE public.food_listings SET status = 'expired' WHERE id = v_listing.id AND status = 'available';
    RAISE EXCEPTION 'Cannot approve request: this food listing has expired or its pickup window has closed.' USING ERRCODE = 'P0001';
  END IF;

  -- Validate listing is still available
  IF v_listing.status <> 'available' THEN
    RAISE EXCEPTION 'This food listing is already % and cannot be double-booked.', v_listing.status USING ERRCODE = '23505';
  END IF;

  -- Validate request status and requested pickup time
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'This collection request is already %.', v_req.status USING ERRCODE = 'P0001';
  END IF;

  IF v_req.requested_pickup_at > v_listing.safe_consume_by THEN
    RAISE EXCEPTION 'Requested pickup time exceeds the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  -- Generate unique collection reference and secure 6-digit one-time pickup code
  v_collection_ref := 'AS-' || TO_CHAR(NOW(), 'YYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_pickup_code := LPAD((FLOOR(RANDOM() * 900000) + 100000)::TEXT, 6, '0');
  v_pickup_code_hash := encode(sha256(convert_to(v_pickup_code, 'UTF8')), 'hex');

  -- Approve selected request
  UPDATE public.collection_requests
  SET status = 'accepted',
      responded_at = NOW()
  WHERE id = v_req.id;

  -- Reserve the listing
  UPDATE public.food_listings
  SET status = 'reserved'
  WHERE id = v_listing.id;

  -- Create collection ledger record (unique partial index enforces 1 active collection per listing)
  INSERT INTO public.collections (
    listing_id,
    request_id,
    donor_id,
    collector_id,
    collection_reference,
    pickup_code_hash,
    pickup_code_expires_at,
    status,
    is_demo
  )
  VALUES (
    v_listing.id,
    v_req.id,
    v_listing.donor_id,
    v_req.collector_id,
    v_collection_ref,
    v_pickup_code_hash,
    v_listing.safe_consume_by,
    'reserved',
    v_listing.is_demo
  )
  RETURNING id INTO v_collection_id;

  -- Notify approved collector (includes reference & one-time pickup code)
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

  -- Reject all competing pending requests & notify those collectors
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

-- 4. PICKUP CONFIRMATION RPC (Idempotent, verifies code or allows collector pickup rejection)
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
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_col.donor_id AND v_actor_id <> v_col.collector_id THEN
    RAISE EXCEPTION 'Unauthorised: only participating donor or collector may confirm pickup.' USING ERRCODE = '42501';
  END IF;

  -- Idempotent guard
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

    UPDATE public.food_listings
    SET status = 'cancelled'
    WHERE id = v_col.listing_id;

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

  -- Verify safe-consume-by deadline has not passed
  IF v_listing.safe_consume_by <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  -- Validate one-time pickup code unless donor is confirming directly
  IF v_actor_id = v_col.collector_id AND (p_pickup_code IS NULL OR encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') <> v_col.pickup_code_hash) THEN
    -- Also allow collection_reference confirmation if pickup code not passed? No, enforce code or donor confirmation.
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

  UPDATE public.food_listings
  SET status = 'collected'
  WHERE id = v_col.listing_id;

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

-- 5. REDISTRIBUTION CONFIRMATION RPC (Idempotent, updates impact & evaluates achievements)
CREATE OR REPLACE FUNCTION public.confirm_redistribution(
  p_collection_id UUID,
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
  v_col public.collections%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_col.collector_id THEN
    RAISE EXCEPTION 'Unauthorised: only the assigned collector may confirm redistribution.' USING ERRCODE = '42501';
  END IF;

  -- Idempotent guard to prevent double-counting
  IF v_col.status = 'completed' THEN
    RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'completed', 'idempotent', TRUE);
  END IF;

  IF v_col.status <> 'collected' THEN
    RAISE EXCEPTION 'Redistribution can only be confirmed after pickup is collected (current status: %).', v_col.status USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.collections
  SET status = 'completed',
      actual_redistributed_weight_kg = COALESCE(p_actual_redistributed_weight_kg, v_col.actual_collected_weight_kg),
      actual_meals_served = p_actual_meals_served,
      condition_notes = COALESCE(p_notes, v_col.condition_notes),
      redistribution_confirmed_at = NOW()
  WHERE id = v_col.id;

  UPDATE public.food_listings
  SET status = 'completed'
  WHERE id = v_col.listing_id;

  -- Evaluate verified achievements for both donor and collector
  PERFORM public.evaluate_user_achievements(v_col.donor_id);
  PERFORM public.evaluate_user_achievements(v_col.collector_id);

  INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
  VALUES
    (v_col.donor_id, 'donation_completed', 'Donation Redistribution Completed', 'Your donation (' || v_col.collection_reference || ') has been redistributed to the community.', v_col.listing_id, 'listing', 'completed-donor-' || v_col.id::TEXT, v_col.is_demo),
    (v_col.collector_id, 'donation_completed', 'Redistribution Impact Recorded', 'Thank you! Impact recorded for ' || v_col.collection_reference || '.', v_col.listing_id, 'listing', 'completed-collector-' || v_col.id::TEXT, v_col.is_demo)
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_actor_id, 'redistribution_completed', 'collection', v_col.id, jsonb_build_object('meals_served', p_actual_meals_served, 'weight_kg', p_actual_redistributed_weight_kg));

  RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'completed', 'idempotent', FALSE);
END;
$$;

-- 6. SAFE CANCELLATION RPC (reopens listing only if collector cancels and food is still valid)
CREATE OR REPLACE FUNCTION public.cancel_collection_reservation(
  p_collection_id UUID,
  p_reason TEXT DEFAULT 'Cancelled before pickup'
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
  v_new_listing_status TEXT := 'cancelled';
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  SELECT * INTO v_col FROM public.collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection record not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id <> v_col.donor_id AND v_actor_id <> v_col.collector_id THEN
    RAISE EXCEPTION 'Unauthorised.' USING ERRCODE = '42501';
  END IF;

  IF v_col.status <> 'reserved' THEN
    RAISE EXCEPTION 'Only reserved collections can be cancelled (current status: %).', v_col.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_col.listing_id FOR UPDATE;

  UPDATE public.collections
  SET status = 'cancelled',
      condition_notes = p_reason
  WHERE id = v_col.id;

  UPDATE public.collection_requests
  SET status = 'cancelled',
      rejection_reason = p_reason
  WHERE id = v_col.request_id;

  -- Reopen only if collector cancelled AND food is still within valid safe & pickup windows
  IF v_actor_id = v_col.collector_id AND v_listing.safe_consume_by > NOW() AND v_listing.pickup_end > NOW() THEN
    v_new_listing_status := 'available';
  ELSIF v_listing.safe_consume_by <= NOW() THEN
    v_new_listing_status := 'expired';
  ELSE
    v_new_listing_status := 'cancelled';
  END IF;

  UPDATE public.food_listings
  SET status = v_new_listing_status
  WHERE id = v_listing.id;

  INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
  VALUES (
    CASE WHEN v_actor_id = v_col.donor_id THEN v_col.collector_id ELSE v_col.donor_id END,
    'collection_cancelled',
    'Collection Reservation Cancelled',
    'Reservation ' || v_col.collection_reference || ' was cancelled. Reason: ' || COALESCE(p_reason, 'None provided'),
    v_listing.id,
    'listing',
    'cancelled-' || v_col.id::TEXT,
    v_col.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  RETURN jsonb_build_object('collection_id', v_col.id, 'listing_status', v_new_listing_status);
END;
$$;

-- 7. SCHEDULED EXPIRY PROCESSOR
CREATE OR REPLACE FUNCTION public.expire_stale_listings()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_expired RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_expired IN
    UPDATE public.food_listings
    SET status = 'expired'
    WHERE status IN ('available', 'draft')
      AND safe_consume_by <= NOW()
    RETURNING id, donor_id, title, is_demo
  LOOP
    v_count := v_count + 1;

    UPDATE public.collection_requests
    SET status = 'expired',
        rejection_reason = 'Listing expired before approval.'
    WHERE listing_id = v_expired.id AND status = 'pending';

    INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
    VALUES (
      v_expired.donor_id,
      'listing_expired',
      'Food Listing Expired',
      '"' || v_expired.title || '" passed its declared safe-consume-by deadline and was marked expired.',
      v_expired.id,
      'listing',
      'expired-' || v_expired.id::TEXT,
      v_expired.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
  END LOOP;

  RETURN v_count;
END;
$$;

-- 8. PUBLIC SAFE IMPACT AGGREGATE RPC
CREATE OR REPLACE FUNCTION public.get_public_impact_summary(p_days INTEGER DEFAULT 0)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_since TIMESTAMPTZ := CASE WHEN p_days > 0 THEN NOW() - (p_days || ' days')::INTERVAL ELSE '-infinity'::TIMESTAMPTZ END;
  v_kg NUMERIC := 0;
  v_meals INTEGER := 0;
  v_completed INTEGER := 0;
  v_donors INTEGER := 0;
  v_collectors INTEGER := 0;
  v_expired INTEGER := 0;
  v_total_terminal INTEGER := 0;
BEGIN
  SELECT
    COALESCE(SUM(COALESCE(actual_redistributed_weight_kg, actual_collected_weight_kg, 0)), 0),
    COALESCE(SUM(COALESCE(actual_meals_served, 0)), 0),
    COUNT(*),
    COUNT(DISTINCT donor_id),
    COUNT(DISTINCT collector_id)
  INTO v_kg, v_meals, v_completed, v_donors, v_collectors
  FROM public.collections
  WHERE status = 'completed'
    AND COALESCE(redistribution_confirmed_at, created_at) >= v_since;

  SELECT
    COUNT(*) FILTER (WHERE status = 'expired'),
    COUNT(*) FILTER (WHERE status IN ('completed', 'expired', 'cancelled'))
  INTO v_expired, v_total_terminal
  FROM public.food_listings
  WHERE created_at >= v_since;

  RETURN jsonb_build_object(
    'total_food_rescued_kg', ROUND(v_kg, 2),
    'actual_meals_redistributed', v_meals,
    'estimated_potential_meals', ROUND(v_kg / 0.4, 1),
    'illustrative_co2e_avoided_kg', ROUND(v_kg * 2.5, 2),
    'completed_donations_count', v_completed,
    'active_donors', v_donors,
    'active_collectors', v_collectors,
    'expired_listings_count', v_expired,
    'completion_rate_percent', CASE WHEN v_total_terminal > 0 THEN ROUND((v_completed::NUMERIC / v_total_terminal) * 100, 1) ELSE 0 END
  );
END;
$$;

-- 9. LEADERBOARD RPC (verified activity only)
CREATE OR REPLACE FUNCTION public.get_leaderboard(p_role TEXT DEFAULT 'donor', p_period TEXT DEFAULT 'all_time')
RETURNS TABLE (
  user_id UUID,
  organisation_name TEXT,
  organisation_type TEXT,
  city TEXT,
  completed_donations BIGINT,
  total_kg_rescued NUMERIC,
  actual_meals_served BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_since TIMESTAMPTZ := CASE
    WHEN p_period = 'weekly' THEN NOW() - INTERVAL '7 days'
    WHEN p_period = 'monthly' THEN NOW() - INTERVAL '30 days'
    ELSE '-infinity'::TIMESTAMPTZ
  END;
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.organisation_name,
    p.organisation_type,
    p.city,
    COUNT(c.id) AS completed_donations,
    ROUND(COALESCE(SUM(COALESCE(c.actual_redistributed_weight_kg, c.actual_collected_weight_kg, 0)), 0), 2) AS total_kg_rescued,
    COALESCE(SUM(COALESCE(c.actual_meals_served, 0)), 0) AS actual_meals_served
  FROM public.profiles p
  INNER JOIN public.collections c
    ON (CASE WHEN p_role = 'donor' THEN c.donor_id ELSE c.collector_id END) = p.id
  WHERE p.role = p_role
    AND c.status = 'completed'
    AND COALESCE(c.redistribution_confirmed_at, c.created_at) >= v_since
  GROUP BY p.id, p.organisation_name, p.organisation_type, p.city
  ORDER BY total_kg_rescued DESC, completed_donations DESC
  LIMIT 25;
END;
$$;

-- Grant execution rights safely
GRANT EXECUTE ON FUNCTION public.approve_collection_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_collection_pickup(UUID, TEXT, NUMERIC, NUMERIC, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_redistribution(UUID, NUMERIC, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_collection_reservation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_impact_summary(INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT) TO authenticated, anon;

