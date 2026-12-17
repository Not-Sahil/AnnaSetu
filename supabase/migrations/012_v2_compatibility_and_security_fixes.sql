-- AnnaSetu Migration 012 (v2 Regression & Security Hardening):
-- 1. Allow trusted SECURITY DEFINER admin verification RPC through guard_profile_immutable_columns().
-- 2. Enforce mutual exclusion between v1 whole-listing approvals and v2 split-mode listings.
-- 3. Preserve RLS listing SELECT visibility for collectors participating in split allocations.

-- 1. Fix guard_profile_immutable_columns() + admin_set_verification_status()
CREATE OR REPLACE FUNCTION public.guard_profile_immutable_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND current_setting('role', true) <> 'service_role'
     AND current_setting('annasetu.trusted_rpc', true) IS DISTINCT FROM '1' THEN
    IF NEW.role <> OLD.role THEN
      RAISE EXCEPTION 'Cannot change user role directly.';
    END IF;
    IF NEW.verification_status <> OLD.verification_status THEN
      RAISE EXCEPTION 'Cannot modify verification_status directly.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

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
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id;
  IF v_actor_role <> 'admin' THEN
    RAISE EXCEPTION 'Unauthorised: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('verified', 'rejected', 'pending_review', 'unverified') THEN
    RAISE EXCEPTION 'Invalid verification status.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('annasetu.trusted_rpc', '1', true);

  UPDATE public.profiles SET verification_status = p_status WHERE id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_actor_id, 'admin_verification_decision', 'profile', p_target_user_id, jsonb_build_object('status', p_status, 'notes', p_notes));

  RETURN jsonb_build_object('user_id', p_target_user_id, 'verification_status', p_status);
END;
$$;

-- 2. Prevent whole-listing collection requests/approvals on split-mode listings
CREATE OR REPLACE FUNCTION public.is_listing_available_for_request(p_listing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.food_listings
    WHERE id = p_listing_id
      AND allocation_mode = 'whole'
      AND status = 'available'
      AND safe_consume_by > NOW()
      AND pickup_end > NOW()
  );
$$;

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

  SELECT * INTO v_req FROM public.collection_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection request not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_listing FROM public.food_listings WHERE id = v_req.listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Food listing not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.donor_id <> v_actor_id THEN
    RAISE EXCEPTION 'Unauthorised: only the listing donor may approve requests.' USING ERRCODE = '42501';
  END IF;

  IF v_listing.allocation_mode <> 'whole' THEN
    RAISE EXCEPTION 'Whole-listing approval is not permitted on split-allocation listings.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.split_allocations
    WHERE listing_id = v_listing.id AND status IN ('reserved', 'collected', 'completed')
  ) THEN
    RAISE EXCEPTION 'Listing already has active split allocations.' USING ERRCODE = '23505';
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

  UPDATE public.collection_requests SET status = 'accepted', responded_at = NOW() WHERE id = v_req.id;
  UPDATE public.food_listings SET status = 'reserved' WHERE id = v_listing.id;

  INSERT INTO public.collections (
    listing_id, request_id, donor_id, collector_id, collection_reference,
    pickup_code_hash, pickup_code_expires_at, status, is_demo
  )
  VALUES (
    v_listing.id, v_req.id, v_listing.donor_id, v_req.collector_id, v_collection_ref,
    v_pickup_code_hash, v_listing.safe_consume_by, 'reserved', v_listing.is_demo
  )
  RETURNING id INTO v_collection_id;

  FOR v_competing IN
    UPDATE public.collection_requests
    SET status = 'rejected',
        rejection_reason = 'Another organisation was approved for this listing.',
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
      v_competing.collector_id, 'request_rejected', 'Collection Request Not Selected',
      'Another organisation was selected for "' || v_listing.title || '".',
      v_listing.id, 'listing', 'req-rejected-' || v_competing.id::TEXT, v_listing.is_demo
    )
    ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;
  END LOOP;

  INSERT INTO public.notifications (
    user_id, type, title, message, related_entity_id, related_entity_type, dedup_key, is_demo
  )
  VALUES (
    v_req.collector_id, 'request_approved', 'Collection Request Approved',
    'Your request for "' || v_listing.title || '" has been approved. Ref: ' || v_collection_ref || ' | Code: ' || v_pickup_code,
    v_listing.id, 'listing', 'req-approved-' || v_req.id::TEXT, v_listing.is_demo
  )
  ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_actor_id, 'collection_approved', 'collection', v_collection_id, jsonb_build_object('listing_id', v_listing.id, 'reference', v_collection_ref));

  RETURN jsonb_build_object(
    'collection_id', v_collection_id,
    'collection_reference', v_collection_ref,
    'pickup_code', v_pickup_code,
    'listing_id', v_listing.id
  );
END;
$$;

-- 3. Preserve food_listings visibility for collectors participating in split allocations
CREATE OR REPLACE FUNCTION public.has_collector_split_requested_listing(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.split_allocation_requests
    WHERE listing_id = p_listing_id AND collector_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.has_collector_split_allocation_for_listing(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.split_allocations
    WHERE listing_id = p_listing_id AND collector_id = p_user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_collector_split_requested_listing(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_collector_split_allocation_for_listing(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "listings_select_scoped" ON public.food_listings;
CREATE POLICY "listings_select_scoped"
  ON public.food_listings FOR SELECT
  TO authenticated
  USING (
    donor_id = auth.uid()
    OR (status = 'available' AND safe_consume_by > NOW())
    OR public.has_collector_requested_listing(id, auth.uid())
    OR public.has_collector_collection_for_listing(id, auth.uid())
    OR public.has_collector_split_requested_listing(id, auth.uid())
    OR public.has_collector_split_allocation_for_listing(id, auth.uid())
  );

