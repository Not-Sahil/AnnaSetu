# AnnaSetu v2 Post-Migration Test Report

**Branch:** `feature/annasetu-v2` (checkpoints: `b24d916` v1 stable, `6f0a7c3` v2 pre-hardening)  
**Date:** 2026-12-17  

---

## Executed Test & Build Suites

| Suite | Scope | Exact Command | Outcome | Notes |
|---|---|---|---|---|
| Backend Unit & Security `pytest` | v1 matching/safety/impact/JWT/concurrency + v2 flags, split OR-Tools, SOS, demand, ML pipeline, VRPTW routing, net impact, Copilot, Vision, SQL assertions (`009`–`013`), pickup lockout simulation | `cd backend; .\.venv\Scripts\python.exe -m pytest -v` | **30 PASSED, 1 SKIPPED** (4.19s) | `tests/test_live_db_integration.py` skipped cleanly until `RUN_LIVE_DB_TESTS=1` on isolated staging DB with `012`+`013` applied |
| Frontend `vitest` | Feature flags (2), v1 domain & pickup lockout + donor reissue (7), v2 300-meal split + partial lockout/reissue + passport (1), UI components (3) | `cd frontend; npm test` | **13 PASSED** (4 files, 5.10s) | All assertions executed cleanly in JSDOM mock sandbox |
| ESLint | TypeScript & React Hooks lint rules | `cd frontend; npm run lint` | **0 errors, 2 warnings** | Pre-existing `react-refresh/only-export-components` in `AuthContext.tsx` & `NotificationsContext.tsx` |
| TypeScript & Vite Build | `tsc -b` + Vite bundle + `VitePWA` (`dist/sw.js`) | `cd frontend; npm run build` | **PASSED** (7.14s) | Zero type errors |
| Flag-Disabled v1 Build | Production build forcing v1 flag-off baseline | `cd frontend; $env:VITE_DISABLE_ALL_V2_FLAGS="true"; npm run build` | **PASSED** | Clean build (`flag_off_build=0`) |
| Playwright E2E (`mock` project) | Landing, `/impact` pre/post redistribution check, `/demo` whole workflow, double-booking rejection proof, pickup + redistribution | `cd frontend; npx playwright test --project=mock --reporter=list` | **1 PASSED** (7.0s) | Runs against Vite `--mode e2e-mock` without touching `.env` |
| Playwright E2E (`staging` project) | Live Supabase `/demo` + `/impact` E2E | `RUN_STAGING_E2E=1 npx playwright test --project=staging` | **NOT EXECUTED** | Deliberately skipped against connected Supabase until `012`–`013` are applied and isolated staging write approval is granted |
| Live DB Read-Only Verification | Anon public RPCs/tables, private table anon blocks, authenticated donor/collector RLS/RPC negative checks | Inline Python probe (`task-680`, `task-612`, `task-623`) | **EXECUTED (READ-ONLY)** | Verified `009`–`011` applied; caught `012` unapplied & missing `service_role` grants fixed in `013` |
| Live PostgreSQL Multi-Session Concurrency & 8-Role RLS Matrix | `tests/test_live_db_integration.py` | `RUN_LIVE_DB_TESTS=1 pytest tests/test_live_db_integration.py` | **SKIPPED (GATED)** | Blocked by unapplied `012` & `013` and non-mutation rule on connected DB |
