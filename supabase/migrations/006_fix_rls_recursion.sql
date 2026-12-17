-- AnnaSetu Migration 006: Break RLS Infinite Recursion between food_listings & collection_requests
-- Uses SECURITY DEFINER helper functions so cross-table policy checks do not trigger recursive RLS.

CREATE OR REPLACE FUNCTION public.is_listing_donor(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.food_listings
    WHERE id = p_listing_id AND donor_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.has_collector_requested_listing(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.collection_requests
    WHERE listing_id = p_listing_id AND collector_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.has_collector_collection_for_listing(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.collections
    WHERE listing_id = p_listing_id AND collector_id = p_user_id
  );
$$;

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
      AND status = 'available'
      AND safe_consume_by > NOW()
      AND pickup_end > NOW()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_safety_check(p_listing_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.food_listings
    WHERE id = p_listing_id
      AND (status = 'available' OR donor_id = p_user_id)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_listing_donor(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_collector_requested_listing(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_collector_collection_for_listing(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_listing_available_for_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_safety_check(UUID, UUID) TO authenticated;

-- Replace food_listings SELECT policy
DROP POLICY IF EXISTS "listings_select_scoped" ON public.food_listings;
CREATE POLICY "listings_select_scoped"
  ON public.food_listings FOR SELECT
  TO authenticated
  USING (
    donor_id = auth.uid()
    OR (status = 'available' AND safe_consume_by > NOW())
    OR public.has_collector_requested_listing(id, auth.uid())
    OR public.has_collector_collection_for_listing(id, auth.uid())
  );

-- Replace food_safety_checks policies
DROP POLICY IF EXISTS "safety_checks_select_scoped" ON public.food_safety_checks;
CREATE POLICY "safety_checks_select_scoped"
  ON public.food_safety_checks FOR SELECT
  TO authenticated
  USING (
    declared_by = auth.uid()
    OR public.can_view_safety_check(listing_id, auth.uid())
  );

DROP POLICY IF EXISTS "safety_checks_insert_donor" ON public.food_safety_checks;
CREATE POLICY "safety_checks_insert_donor"
  ON public.food_safety_checks FOR INSERT
  TO authenticated
  WITH CHECK (
    declared_by = auth.uid()
    AND public.is_listing_donor(listing_id, auth.uid())
  );

-- Replace collection_requests policies
DROP POLICY IF EXISTS "requests_select_participants" ON public.collection_requests;
CREATE POLICY "requests_select_participants"
  ON public.collection_requests FOR SELECT
  TO authenticated
  USING (
    collector_id = auth.uid()
    OR public.is_listing_donor(listing_id, auth.uid())
  );

DROP POLICY IF EXISTS "requests_insert_collector_eligible" ON public.collection_requests;
CREATE POLICY "requests_insert_collector_eligible"
  ON public.collection_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    collector_id = auth.uid()
    AND status = 'pending'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'collector')
    AND public.is_listing_available_for_request(listing_id)
  );

DROP POLICY IF EXISTS "requests_update_participants_safe" ON public.collection_requests;
CREATE POLICY "requests_update_participants_safe"
  ON public.collection_requests FOR UPDATE
  TO authenticated
  USING (
    collector_id = auth.uid()
    OR public.is_listing_donor(listing_id, auth.uid())
  )
  WITH CHECK (
    status IN ('cancelled', 'rejected')
  );

