# AnnaSetu System Architecture

## 1. Layered Design

1. **Presentation Layer (`frontend/src/`)**
   - Role-separated portals (`/donor/*`, `/collector/*`) and shared sustainability views (`/impact`, `/leaderboard`, `/demo`).
   - Lazy-loaded pages and interactive Leaflet/Recharts bundles.
2. **Application & State Layer**
   - `AuthContext` manages Supabase Auth sessions, role metadata, and profile hydration.
   - `dataService` routes authenticated CRUD + Storage + Realtime directly to Supabase while invoking `SECURITY DEFINER` RPCs for atomic state transitions.
3. **Dedicated Backend Services (`backend/app/`)**
   - FastAPI verifies Supabase JWT signatures, `iss`, `exp`, and `aud="authenticated"`.
   - `matching_service.py`: Hard eligibility filtering (expiry, status, diet, category, capacity, refrigeration, conservative transit feasibility) followed by deterministic weighted scoring (`35%` proximity, `25%` time feasibility, `20%` demand, `10%` capacity, `10%` category/diet).
   - `distance_service.py`: Great-circle Haversine formula (explicitly labelled straight-line, never road distance).
   - `impact_service.py`: Computes verified totals strictly from `completed` collections, deduplicated by ID, keeping `actual_meals_served` distinct from `estimated_potential_meals`.
4. **PostgreSQL & Security Layer (`supabase/migrations/`)**
   - RLS enabled on all 11 tables.
   - `guard_profile_immutable_columns` prevents client-side role or `verification_status` escalation.
   - `guard_listing_lifecycle` prevents editing critical food attributes after reservation and forces status transitions (`reserved`, `collected`, `completed`) through transactional RPCs.
   - **Double-Booking Prevention**:
     - `idx_collections_one_active_per_listing` unique partial index on `collections(listing_id) WHERE status IN ('reserved', 'collected', 'completed')`.
     - `idx_requests_one_pending_per_collector` unique partial index preventing duplicate active requests per collector/listing.
     - `approve_collection_request(UUID)` acquires `SELECT ... FOR UPDATE` row locks on both request and listing, verifies expiry and ownership, generates a SHA-256 hashed 6-digit pickup code, rejects competing requests, and emits deduplicated notifications atomically.

## 2. Future Extension Readiness

The normalised schema and decoupled FastAPI service structure support adding:
- Volunteer dispatch tables linked to `collections.id`
- QR traceability tokens layered on `collections.collection_reference`
- ML demand forecasting & route optimisation routers inside `backend/app/routers/`
- Smart split donations via child allocation rows under `food_listings`

