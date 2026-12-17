# AnnaSetu v2 Database Migrations Inventory

## Connected Database Environment
- **Target:** Hosted remote Supabase PostgreSQL sandbox (`BACKEND_KEYS_PRESENT`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_SECRET`). No direct `DATABASE_URL` / CLI / local Docker Postgres engine is configured in the environment.
- **Data Profile (Read-Only Verified):** 6 seeded `is_demo = TRUE` profiles (`3 donor`, `3 collector`), `0` non-demo user profiles.

## Migration Status Matrix

| Migration | Purpose | Live DB Status | Verification Notes |
|---|---|---|---|
| `001`–`008` | Base AnnaSetu v1 schema, RLS, atomic booking RPCs, `005` grants, `006` recursion fix, `007` SHA-256, `008` lifecycle guard | **Applied** | Existing v1 flows verified read-only & unit tested |
| `009_v2_stage1_public_charts_and_security.sql` | `pickup_code_attempts`, `get_public_impact_charts()`, enhanced `expire_stale_listings()` | **Applied** | Verified column + `anon` RPC execution |
| `010_v2_stage2_core_innovations.sql` | Split allocation tables/RPCs, SOS rescue tables, demand tables, passport events/RPC | **Applied** | Tables/RPCs exist for `authenticated`/`anon`; missing `service_role` table grants |
| `011_v2_stage4_and_stage5_ecosystem.sql` | Expanded roles, non-admin signup guard, verification docs, volunteers, recovery, recurring, events, cold-chain, push, CSR | **Applied** | Tables & RPCs exist (`admin_set_verification_status`, `claim_transport_task`); missing `service_role` table grants & RLS split needed |
| `012_v2_compatibility_and_security_fixes.sql` | `guard_profile_immutable_columns()` `trusted_rpc` support, whole/split mutual exclusion, split collector `food_listings` RLS visibility | **NOT YET APPLIED** | Confirmed missing in schema cache (`has_collector_split_requested_listing` not found) |
| `013_v2_pickup_verification_hardening.sql` | Fixes attempt-counter rollback in `confirm_collection_pickup()` & `confirm_partial_pickup()`, adds `reissue_*` RPCs, hardens `allocation_mode` guard & `verif_docs`/`reports` RLS, adds `service_role` + `authenticated` grants | **NOT YET APPLIED (NEW)** | Prepared in repo; requires user review & execution in Supabase SQL Editor |

## Required Manual Application Steps (For User Approval)
Execute in order inside the Supabase SQL Editor (do **not** re-run `001`–`011`):
1. Run `supabase/migrations/012_v2_compatibility_and_security_fixes.sql`.
2. Run `supabase/migrations/013_v2_pickup_verification_hardening.sql`.
3. Optionally enable scheduled expiry in `pg_cron` (`*/5 * * * * SELECT public.expire_stale_listings();`) if `pg_cron` extension is enabled on the Supabase project.
