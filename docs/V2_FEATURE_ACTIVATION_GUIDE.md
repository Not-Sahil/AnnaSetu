# AnnaSetu v2 Feature Activation Guide & Checklist

**Default Policy:** All 19 v2 feature flags in `frontend/src/config/featureFlags.ts` and `backend/app/config.py` MUST remain `false` by default until prerequisite SQL migrations (`012` + `013`) and staging integration checks pass.

## Phased Activation Order

1. **Always-On v1 Hardening (No Flag Required, Already Safe):**
   - Public Impact Charts (`get_public_impact_charts` — verified live `anon`) & Donor-Side Collector Recommendations (`GET /api/matching/listings/{id}/collectors` with proximity fallback).
2. **Batch A — Core Allocation, Demand & Passport (Requires `012` + `013` Applied + Live Staging Pass):**
   - `smartSplitAllocation` (`VITE_FLAG_SMART_SPLIT_ALLOCATION` / `FLAG_SMART_SPLIT_ALLOCATION`)
   - `demandIntelligence` (`VITE_FLAG_DEMAND_INTELLIGENCE` / `FLAG_DEMAND_INTELLIGENCE`)
   - `digitalFoodPassport` (`VITE_FLAG_DIGITAL_FOOD_PASSPORT` / `FLAG_DIGITAL_FOOD_PASSPORT`)
   - `emergencyRescue` (`VITE_FLAG_EMERGENCY_RESCUE` / `FLAG_EMERGENCY_RESCUE`) — manual SOS only until automated escalation job is added.
3. **Batch B — Backend ML, Routing & Copilot (Requires FastAPI Live + Auth JWT):**
   - `surplusForecasting`, `routeOptimisation`, `aiCopilot` (and `adminVerification` *only after* `012`+`013` are applied and tested with an explicit admin account).
4. **Keep Disabled Until Live Supabase Integration Replaces `mockV2Store` / Static UI:**
   - `volunteerNetwork`, `wasteRecovery`, `recurringDonations`, `eventRescue`, `coldChainMonitoring`, `csrPortal`, `advancedAnalytics` (frontend tab pending), `foodImageRecognition` (frontend button pending), `pushNotifications` (VAPID storage pending), `multilingualSupport` (partial strings), `pwaSupport` (offline form hook pending).

## Startup & Verification Commands
- Backend tests: `cd backend && .\.venv\Scripts\python.exe -m pytest -v`
- Frontend unit tests & build: `cd frontend && npm test && npm run lint && npm run build`
- Flag-off v1 build check: `$env:VITE_DISABLE_ALL_V2_FLAGS="true"; npm run build`
- Mock E2E workflow: `cd frontend && npx playwright test --project=mock --reporter=list`
- Staging PostgreSQL integration (only after `012`+`013` on staging): `RUN_LIVE_DB_TESTS=1 .\.venv\Scripts\python.exe -m pytest tests/test_live_db_integration.py -v`

