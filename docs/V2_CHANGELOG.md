# AnnaSetu v2 Changelog

## Post-Migration Hardening & Stabilisation (Current Phase)
- **Live Schema Audit:** Verified `009`–`011` applied on connected Supabase sandbox; identified `012` unapplied and `42501 permission denied` on `010`/`011` tables for `service_role`.
- **Migration `013_v2_pickup_verification_hardening.sql`:**
  - Fixed pickup attempt counter rollback in `confirm_collection_pickup()` and `confirm_partial_pickup()` by returning structured verification failure JSONB while committing `pickup_code_attempts` atomically under `FOR UPDATE`.
  - Enforced active lockout check prior to code/QR evaluation so valid credentials cannot bypass a lock.
  - Added donor-only `reissue_collection_pickup_code()` and `reissue_partial_pickup_credentials()` RPCs with prior-code invalidation and secret-free audit logs.
  - Hardened `guard_listing_lifecycle()` against `allocation_mode` changes once active collections or split allocations exist.
  - Split `verification_documents` and `user_reports` RLS policies to prevent owner self-approval and restored `service_role` + `authenticated` grants.
- **Frontend & Tests:**
  - Updated `dataService.ts`, `v2DataService.ts`, and `DonorListingDetailPage.tsx` for structured failure handling, mock lockout parity, and pickup code reissue.
  - Extracted `roleRouting.ts` (`getDashboardPathForRole`) resolving the extra ESLint warning.
  - Split Playwright into `mock` (`--mode e2e-mock`) and gated `staging` projects (`annasetu.spec.ts`), passing mock E2E cleanly with zero edits to `.env`.
  - Added `backend/tests/test_v2_pickup_hardening.py` and gated `backend/tests/test_live_db_integration.py` (Tests A–F + 8-role RLS matrix).

## Prior v2 Stages (Checkpoint `6f0a7c3`)
- **Stage 0–6:** Feature flags, Stage 1 public charts & donor matching recommendations (`009`), Stage 2 OR-Tools split allocation / SOS / demand / passport (`010`), Stage 3 ML forecasting / VRPTW routing / net analytics, Stages 4–5 ecosystem modules (`011`), Regression review fixes (`012`).
