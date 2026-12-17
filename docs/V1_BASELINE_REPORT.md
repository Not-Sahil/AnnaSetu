# AnnaSetu v1 Baseline Report (Stage 0)

**Date:** 2026-12-17  
**Branch:** `feature/annasetu-v2` (branched from `main` at commit `b24d916` — *Stable AnnaSetu v1 checkpoint*)  
**Environment:** Windows PowerShell, Node v22.15.0, Python 3.11.5, live `frontend/.env` & `backend/.env` configured for Supabase.

---

## 1. Baseline Test & Build Results

| Check | Command | Result | Notes |
|---|---|---|---|
| Backend unit & API tests | `backend\.venv\Scripts\python.exe -m pytest -v` | **12 / 12 PASSED** | Matching, impact, safety, JWT auth, concurrency lock simulation, SQL assertions |
| Frontend unit & UI tests | `cd frontend && npm test` | **9 / 9 PASSED** | `domainLogic.test.ts` (6), `components.test.tsx` (3) |
| TypeScript & Vite build | `cd frontend && npm run build` | **PASSED** | `tsc -b` + `vite build` succeeded in 7.18s |
| ESLint | `cd frontend && npm run lint` | **0 errors** | 2 `react-refresh/only-export-components` warnings (`AuthContext`, `NotificationsContext`) |
| Playwright E2E | `cd frontend && npx playwright test` | **0 / 1 FAILED** | **Pre-existing assertion mismatch in live-Supabase mode** (see below) |

### Recorded Pre-Existing E2E Failure
- In `frontend/e2e/annasetu.spec.ts:17`, the test asserts `getByText(/Blocked competing request automatically/i)`.
- When `frontend/.env` is configured (live Supabase mode), `GuidedDemoPage.tsx` executes steps 1–12 against real Supabase and sets the concurrency proof message to `"PostgreSQL FOR UPDATE lock + unique partial index reserved the listing atomically and rejected competing pending requests."` rather than the mock-mode `"Blocked competing request automatically..."` string.
- Recorded here as a pre-existing baseline discrepancy; not caused by v2 changes.

---

## 2. Verified v1 Architecture Inventory (Source of Truth)

### Database (`supabase/migrations/001` – `008`)
- **11 Tables:** `profiles`, `collector_preferences`, `food_listings`, `food_safety_checks`, `collection_requests`, `collections`, `notifications`, `achievements`, `user_achievements`, `impact_factors`, `activity_logs`.
- **Constraints & Indexes:** `idx_collections_one_active_per_listing` (partial unique index on `collections(listing_id) WHERE status IN ('reserved', 'collected', 'completed')`), `idx_requests_one_pending_per_collector`, `idx_notifications_dedup`.
- **Guards & Triggers:** `guard_profile_immutable_columns()`, `guard_listing_lifecycle()` (with transaction-local `annasetu.trusted_rpc = '1'`), `handle_new_user()`.
- **Transactional RPCs:** `approve_collection_request`, `confirm_collection_pickup`, `confirm_redistribution`, `cancel_collection_reservation`, `expire_stale_listings`, `get_public_impact_summary`, `get_leaderboard`, `reset_demo_sandbox`, plus non-recursive RLS helper functions (`is_listing_donor`, `has_collector_requested_listing`, `has_collector_collection_for_listing`, `is_listing_available_for_request`, `can_view_safety_check`).

### Backend (`backend/app/`)
- FastAPI `main.py` mounting `/api/health`, `/api/matching/*`, `/api/analytics/*`.
- `supabase==2.34.2`, `fastapi==0.115.6`, `pydantic==2.14.4`, `PyJWT==2.15.1`.
- Services: `matching_service.py`, `distance_service.py`, `safety_service.py`, `impact_service.py`.

### Frontend (`frontend/src/`)
- React 18.3.1, Vite 6, TypeScript 5.6, Tailwind 3.4, React Router 6, TanStack Query 5, React Hook Form + Zod, Recharts 2.15, React Leaflet 4.2 + Leaflet 1.9.4, Sonner, `@supabase/supabase-js` 2.47.
- Contexts: `AuthContext` (`donor` | `collector`), `NotificationsContext`.
- Data layer: `dataService.ts` routing to Supabase or `mockSandbox.ts`.

---

## 3. Identified Integration Points & Risk Boundaries for v2
1. **Whole vs. Split Donations:** `idx_collections_one_active_per_listing` enforces 1 active collection per listing in `collections`. Keep `collections` + `approve_collection_request` strictly for `allocation_mode = 'whole'`, and introduce additive `split_allocations` / `split_allocation_requests` tables + versioned RPCs for `allocation_mode = 'split'`.
2. **Public Impact Charts:** `/impact` charts currently rely on `authenticated` RLS for `collections` and `food_listings`. Adding `get_public_impact_charts()` (`SECURITY DEFINER`) will preserve RLS while enabling anonymous chart rendering.
3. **New User Roles (`volunteer`, `recovery_partner`, `admin`):** `profiles.role` has `CHECK (role IN ('donor', 'collector'))` and `handle_new_user()` clamps unknown signup roles to `'donor'`. Use additive `ALTER TABLE` constraint expansion + prevent self-assignment of `'admin'` in `handle_new_user()`.
4. **Feature Flag Isolation:** All v2 routes, navigation items, UI panels, and `/api/v2/*` backend endpoints must check centralised feature flags so disabling all v2 flags restores exact v1 behaviour.

