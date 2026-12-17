# AnnaSetu v2 Database Validation Report

**Execution Mode:** Read-only PostgREST / Supabase Auth validation against the connected remote Supabase sandbox (zero destructive writes or demo resets performed against live records).

---

## 1. Read-Only Live Verification Results (`009`–`011`)
- **Anonymous Public Access (`anon` role):**
  - `get_public_impact_charts(p_days=0)`: **PASSED** — returned only `['category_distribution', 'donor_contributions', 'status_distribution', 'time_series']` (no PII, addresses, or pickup credentials).
  - `get_public_impact_summary(p_days=0)`: **PASSED** — returned `{total_food_rescued_kg: 16.0, completed_donations_count: 1, estimated_potential_meals: 40.0, actual_meals_redistributed: 42, illustrative_co2e_avoided_kg: 40.0}`.
  - `get_public_food_passport('AS-NONE')`: **PASSED** — returned `None` cleanly.
  - `demand_snapshots`, `passport_events`, `achievements` (5 rows), `impact_factors` (7 rows): **PASSED** (`anon` `SELECT` permitted).
  - Negative RLS checks on `profiles`, `food_listings`, `collections`, `collection_requests`, `notifications`, `activity_logs`, `verification_documents`, `split_allocations`: **PASSED** — all blocked with `42501 permission denied`.
- **Authenticated Roles (`donor.demo@annasetu.org` & `collector.demo@annasetu.org`):**
  - Cross-user `notifications`, cross-collector `collection_requests`, and cross-user `activity_logs` queries returned **0 rows**.
  - Unauthorised RPC calls (`donor` / `collector` -> `admin_set_verification_status`, `donor` -> `claim_transport_task`, `anon` -> `approve_collection_request` / `confirm_collection_pickup`) were rejected with SQLSTATE `42501` / `28000`.
- **Confirmed Discrepancies Caught Live:**
  1. `service_role` client (`SUPABASE_SERVICE_ROLE_KEY`) received `42501 permission denied` on all 22 tables created in `010` and `011` (patched in `013`).
  2. `012_v2_compatibility_and_security_fixes.sql` (`has_collector_split_requested_listing`, `has_collector_split_allocation_for_listing`, updated `guard_profile_immutable_columns`, updated `approve_collection_request`) is **not yet applied** on the connected database.

## 2. Gated Write / Concurrency / 8-Role RLS Suite Status
- Reproducible suite authored in `backend/tests/test_live_db_integration.py` covering Tests A–F and 8-role RLS isolation (`Donor A/B`, `Collector A/B`, `Volunteer`, `Recovery Partner`, `Admin`, `Anon`).
- **Execution Status:** `SKIPPED` (`RUN_LIVE_DB_TESTS=1` unset). Multi-session PostgreSQL concurrency/write integration could not be executed live because local PostgreSQL/`supabase` CLI/Docker engine are unavailable (`dockerDesktopLinuxEngine` offline) and migrations `012`–`013` require user execution on an isolated staging DB first.

