# AnnaSetu v2 Regression & Test Report

**Branch:** `feature/annasetu-v2` (compared against `main` @ `b24d916`)  
**Date:** 2026-12-17  

---

## Executed Test Suites

| Suite | Scope | Command | Result |
|---|---|---|---|
| Backend `pytest` | v1 matching, impact, safety, JWT auth, concurrency lock + v2 flags, OR-Tools split allocation, SOS rescue, demand summary, ML forecasting (XGBoost/RF + leakage guard), OR-Tools VRPTW routing, advanced net-benefit analytics, Copilot EN/HI/MR, Vision boundaries, SQL security checks (`009`–`012`) | `cd backend && .\.venv\Scripts\python.exe -m pytest -v` | **28 / 28 PASSED** (3.34s) |
| Frontend `vitest` | Feature flags (2), v1 domain & double-booking (6), v2 300-meal split allocation + overbooking lock + public passport (1), UI components (3) | `cd frontend && npm test` | **12 / 12 PASSED** (4 files, 4.44s) |
| Frontend `eslint` | TypeScript + React Hooks lint rules | `cd frontend && npm run lint` | **0 errors** (3 `react-refresh/only-export-components` warnings) |
| Frontend Typecheck & Build | Full `tsc -b` + `vite build` + `vite-plugin-pwa` SW generation | `cd frontend && npm run build` | **PASSED** (`dist/sw.js` & `manifest.webmanifest` built in 7.44s) |
| Flag-Disabled v1 Build | Production build with `VITE_DISABLE_ALL_V2_FLAGS="true"` | `cd frontend; $env:VITE_DISABLE_ALL_V2_FLAGS="true"; npm run build` | **PASSED** (7.46s) |
| Playwright E2E | Public landing + `/demo` live flow | `cd frontend && npx playwright test --reporter=list` | **0 / 1 FAILED** at `annasetu.spec.ts:17` (pre-existing mock-only assertion mismatch in live-Supabase mode, matching `docs/V1_BASELINE_REPORT.md`) |

---

## Compatibility & Migration Notes
- Additive SQL migrations `009`, `010`, `011`, and `012` (`supabase/migrations/012_v2_compatibility_and_security_fixes.sql`) have **not** been applied to the user's live Supabase database (per Section 2.5 migration safety).
- All 19 v2 feature flags default to `false` until migrations `009`–`012` are applied in an isolated Supabase environment and flags are explicitly enabled.
