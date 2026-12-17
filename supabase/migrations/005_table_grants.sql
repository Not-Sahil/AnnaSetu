-- AnnaSetu Migration 005: Explicit Schema & Table Grants for Supabase Roles
-- Fixes "permission denied for table profiles" when default schema privileges
-- are restricted in PostgreSQL. RLS policies still enforce row-level ownership.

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
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

