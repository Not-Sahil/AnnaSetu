-- AnnaSetu Migration 009 (v2 Stage 1): Public Impact Charts RPC, Enhanced Expiry Processor,
-- and Pickup Code Attempt-Limit Brute-Force Protection (Additive, Non-Breaking).

-- 1. Pickup code attempt counter (additive column on collections)
ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS pickup_code_attempts INTEGER NOT NULL DEFAULT 0;

-- 2. Public-safe aggregated charts RPC (no PII, no addresses, no phone numbers)
CREATE OR REPLACE FUNCTION public.get_public_impact_charts(p_days INTEGER DEFAULT 0)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_since TIMESTAMPTZ := CASE
    WHEN p_days > 0 THEN NOW() - (p_days || ' days')::INTERVAL
    ELSE '-infinity'::TIMESTAMPTZ
  END;
  v_time_series JSONB;
  v_categories JSONB;
  v_statuses JSONB;
  v_donors JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.day_iso), '[]'::jsonb)
  INTO v_time_series
  FROM (
    SELECT
      TO_CHAR(DATE_TRUNC('day', COALESCE(c.redistribution_confirmed_at, c.created_at)), 'YYYY-MM-DD') AS day_iso,
      TO_CHAR(DATE_TRUNC('day', COALESCE(c.redistribution_confirmed_at, c.created_at)), 'DD Mon') AS date,
      ROUND(COALESCE(SUM(COALESCE(c.actual_redistributed_weight_kg, c.actual_collected_weight_kg, 0)), 0), 2) AS kg,
      COALESCE(SUM(COALESCE(c.actual_meals_served, 0)), 0) AS meals,
      ROUND(COALESCE(SUM(COALESCE(c.actual_redistributed_weight_kg, c.actual_collected_weight_kg, 0)), 0) * 2.5, 2) AS co2e,
      COUNT(*) AS count
    FROM public.collections c
    WHERE c.status = 'completed'
      AND COALESCE(c.redistribution_confirmed_at, c.created_at) >= v_since
    GROUP BY 1, 2
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(cat)), '[]'::jsonb)
  INTO v_categories
  FROM (
    SELECT
      COALESCE(fl.category, 'other') AS category,
      ROUND(COALESCE(SUM(COALESCE(c.actual_redistributed_weight_kg, c.actual_collected_weight_kg, 0)), 0), 2) AS kg,
      COUNT(*) AS count
    FROM public.collections c
    LEFT JOIN public.food_listings fl ON fl.id = c.listing_id
    WHERE c.status = 'completed'
      AND COALESCE(c.redistribution_confirmed_at, c.created_at) >= v_since
    GROUP BY 1
  ) cat;

  SELECT COALESCE(jsonb_agg(row_to_json(st)), '[]'::jsonb)
  INTO v_statuses
  FROM (
    SELECT
      fl.status AS status,
      COUNT(*) AS count
    FROM public.food_listings fl
    WHERE fl.created_at >= v_since
    GROUP BY fl.status
  ) st;

  SELECT COALESCE(jsonb_agg(row_to_json(dn)), '[]'::jsonb)
  INTO v_donors
  FROM (
    SELECT
      p.organisation_name AS name,
      ROUND(COALESCE(SUM(COALESCE(c.actual_redistributed_weight_kg, c.actual_collected_weight_kg, 0)), 0), 2) AS kg,
      COUNT(*) AS donations
    FROM public.collections c
    INNER JOIN public.profiles p ON p.id = c.donor_id
    WHERE c.status = 'completed'
      AND COALESCE(c.redistribution_confirmed_at, c.created_at) >= v_since
    GROUP BY p.organisation_name
    ORDER BY kg DESC
    LIMIT 10
  ) dn;

  RETURN jsonb_build_object(
    'time_series', v_time_series,
    'category_distribution', v_categories,
    'status_distribution', v_statuses,
    'donor_contributions', v_donors
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_impact_charts(INTEGER) TO authenticated, anon;

-- 3. Strengthened expire_stale_listings() handling reserved listings past safe deadline
-- Never expires collected or completed listings.
CREATE OR REPLACE FUNCTION public.expire_stale_listings()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_expired RECORD;
  v_res RECORD;
  v_count INTEGER := 0;
BEGIN
  PERFORM set_config('annasetu.trusted_rpc', '1', true);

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
      v_expired.id, 'listing', 'expired-' || v_expired.id::TEXT, v_expired.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
  END LOOP;

  -- Safely expire uncollected reserved listings whose safe_consume_by passed
  FOR v_res IN
    SELECT c.id AS collection_id, c.listing_id, c.request_id, c.donor_id, c.collector_id, c.is_demo, fl.title
    FROM public.collections c
    INNER JOIN public.food_listings fl ON fl.id = c.listing_id
    WHERE c.status = 'reserved'
      AND fl.status = 'reserved'
      AND fl.safe_consume_by <= NOW()
  LOOP
    v_count := v_count + 1;

    UPDATE public.collections
    SET status = 'cancelled',
        condition_notes = 'Reservation expired after declared safe-consume-by deadline.'
    WHERE id = v_res.collection_id AND status = 'reserved';

    UPDATE public.collection_requests
    SET status = 'expired',
        rejection_reason = 'Reservation expired before pickup.'
    WHERE id = v_res.request_id;

    UPDATE public.food_listings
    SET status = 'expired'
    WHERE id = v_res.listing_id AND status = 'reserved';

    INSERT INTO public.notifications (user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo)
    VALUES
      (v_res.donor_id, 'listing_expired', 'Reserved Listing Expired', '"' || v_res.title || '" passed its safe-consume-by window before pickup.', v_res.listing_id, 'listing', 'res-exp-d-' || v_res.collection_id::TEXT, v_res.is_demo),
      (v_res.collector_id, 'listing_expired', 'Pickup Window Expired', '"' || v_res.title || '" passed its safe-consume-by deadline and can no longer be collected.', v_res.listing_id, 'listing', 'res-exp-c-' || v_res.collection_id::TEXT, v_res.is_demo)
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
  END LOOP;

  RETURN v_count;
END;
$$;

-- 4. Strengthen confirm_collection_pickup with attempt limits (max 5 wrong codes) & code expiry check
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
      v_col.donor_id, 'pickup_rejected', 'Pickup Rejected During Inspection',
      'Collection ' || v_col.collection_reference || ' was rejected at pickup due to condition/storage concerns.',
      v_col.listing_id, 'listing', 'pickup-rejected-' || v_col.id::TEXT, v_col.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

    RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'rejected_at_pickup');
  END IF;

  IF v_listing.safe_consume_by <= NOW() OR v_col.pickup_code_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot confirm pickup after the declared safe-consume-by deadline.' USING ERRCODE = 'P0001';
  END IF;

  IF v_actor_id = v_col.collector_id THEN
    IF v_col.pickup_code_attempts >= 5 THEN
      RAISE EXCEPTION 'Too many invalid pickup code attempts (5/5). Ask the donor to confirm handover directly.' USING ERRCODE = 'P0001';
    END IF;

    IF p_pickup_code IS NULL OR encode(sha256(convert_to(TRIM(p_pickup_code), 'UTF8')), 'hex') <> v_col.pickup_code_hash THEN
      UPDATE public.collections
      SET pickup_code_attempts = pickup_code_attempts + 1
      WHERE id = v_col.id;
      RAISE EXCEPTION 'Invalid one-time pickup code (% attempts remaining).', GREATEST(0, 4 - v_col.pickup_code_attempts) USING ERRCODE = 'P0001';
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

  RETURN jsonb_build_object('collection_id', v_col.id, 'status', 'collected', 'idempotent', FALSE);
END;
$$;

