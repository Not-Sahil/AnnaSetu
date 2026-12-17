-- AnnaSetu Migration 002: Row Level Security (RLS), Guards, and Storage Policies

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collector_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_safety_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.impact_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Explicit table-level grants (RLS policies below still enforce row-level access)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.collector_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.food_listings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.food_safety_checks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.collection_requests TO authenticated;
GRANT SELECT ON public.collections TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT ON public.achievements TO anon, authenticated;
GRANT SELECT ON public.user_achievements TO authenticated;
GRANT SELECT ON public.impact_factors TO anon, authenticated;
GRANT SELECT ON public.activity_logs TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Profiles: users can read own profile; authenticated users can read public org metadata (not sensitive edits)
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Prevent role or verification_status escalation by non-admin users
CREATE OR REPLACE FUNCTION public.guard_profile_immutable_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' THEN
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

CREATE TRIGGER trg_guard_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_immutable_columns();

-- Collector Preferences
CREATE POLICY "collector_prefs_select_authenticated"
  ON public.collector_preferences FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "collector_prefs_insert_own"
  ON public.collector_preferences FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = collector_id
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'collector')
  );

CREATE POLICY "collector_prefs_update_own"
  ON public.collector_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = collector_id)
  WITH CHECK (auth.uid() = collector_id);

-- Helper functions for cross-table RLS checks without infinite recursion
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

-- Food Listings
-- Donors see all their own listings; collectors/authenticated users see available (non-expired) listings or listings they requested/collected
CREATE POLICY "listings_select_scoped"
  ON public.food_listings FOR SELECT
  TO authenticated
  USING (
    donor_id = auth.uid()
    OR (status = 'available' AND safe_consume_by > NOW())
    OR public.has_collector_requested_listing(id, auth.uid())
    OR public.has_collector_collection_for_listing(id, auth.uid())
  );

CREATE POLICY "listings_insert_donor_only"
  ON public.food_listings FOR INSERT
  TO authenticated
  WITH CHECK (
    donor_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'donor')
  );

CREATE POLICY "listings_update_donor_own"
  ON public.food_listings FOR UPDATE
  TO authenticated
  USING (donor_id = auth.uid())
  WITH CHECK (donor_id = auth.uid());

-- Guard critical listing edits once reserved/collected/completed & prevent direct status bypass
CREATE OR REPLACE FUNCTION public.guard_listing_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND current_setting('role', true) <> 'service_role'
     AND current_setting('annasetu.trusted_rpc', true) IS DISTINCT FROM '1' THEN
    -- Prevent bypassing RPCs to mark reserved/collected/completed directly
    IF NEW.status IN ('reserved', 'collected', 'completed') AND NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'Listing status transitions to % must be performed via authorised transactional functions.', NEW.status;
    END IF;

    -- Prevent silent deletion or modification of historical completed/collected listings
    IF OLD.status IN ('reserved', 'collected', 'completed') THEN
      IF NEW.title <> OLD.title
        OR NEW.category <> OLD.category
        OR NEW.dietary_type <> OLD.dietary_type
        OR NEW.quantity <> OLD.quantity
        OR NEW.unit <> OLD.unit
        OR NEW.safe_consume_by <> OLD.safe_consume_by
        OR NEW.prepared_at <> OLD.prepared_at THEN
        RAISE EXCEPTION 'Cannot edit critical food details while listing is %.', OLD.status;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_listing_lifecycle
  BEFORE UPDATE ON public.food_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_listing_lifecycle();

-- Food Safety Checks
CREATE POLICY "safety_checks_select_scoped"
  ON public.food_safety_checks FOR SELECT
  TO authenticated
  USING (
    declared_by = auth.uid()
    OR public.can_view_safety_check(listing_id, auth.uid())
  );

CREATE POLICY "safety_checks_insert_donor"
  ON public.food_safety_checks FOR INSERT
  TO authenticated
  WITH CHECK (
    declared_by = auth.uid()
    AND public.is_listing_donor(listing_id, auth.uid())
  );

CREATE POLICY "safety_checks_update_donor"
  ON public.food_safety_checks FOR UPDATE
  TO authenticated
  USING (declared_by = auth.uid())
  WITH CHECK (declared_by = auth.uid());

-- Collection Requests
CREATE POLICY "requests_select_participants"
  ON public.collection_requests FOR SELECT
  TO authenticated
  USING (
    collector_id = auth.uid()
    OR public.is_listing_donor(listing_id, auth.uid())
  );

CREATE POLICY "requests_insert_collector_eligible"
  ON public.collection_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    collector_id = auth.uid()
    AND status = 'pending'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'collector')
    AND public.is_listing_available_for_request(listing_id)
  );

-- Collectors may cancel their own pending request; donors may reject a pending request on their listing;
-- Acceptance MUST go through approve_collection_request RPC.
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

-- Collections: Read-only for donor and collector; all writes via SECURITY DEFINER RPCs
CREATE POLICY "collections_select_participants"
  ON public.collections FOR SELECT
  TO authenticated
  USING (donor_id = auth.uid() OR collector_id = auth.uid());

-- Notifications: Read and mark-as-read for own notifications only
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own_read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Achievements & Impact Factors: public read for authenticated & anon
CREATE POLICY "achievements_select_all"
  ON public.achievements FOR SELECT
  TO authenticated, anon
  USING (TRUE);

CREATE POLICY "user_achievements_select_authenticated"
  ON public.user_achievements FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "impact_factors_select_all"
  ON public.impact_factors FOR SELECT
  TO authenticated, anon
  USING (TRUE);

CREATE POLICY "activity_logs_select_own"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (actor_id = auth.uid());

-- =====================================================================
-- SUPABASE STORAGE BUCKET & POLICIES (food-images)
-- =====================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'food-images',
  'food-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "food_images_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'food-images');

CREATE POLICY "food_images_authenticated_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'food-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "food_images_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'food-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Enable Realtime on key tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.food_listings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.collection_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.collections;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

