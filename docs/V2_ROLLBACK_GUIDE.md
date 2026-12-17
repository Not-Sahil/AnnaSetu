# AnnaSetu v2 Rollback & Recovery Guide

## 1. Instant Feature Flag Rollback (Zero Downtime)
- **Frontend:** Set `VITE_DISABLE_ALL_V2_FLAGS=true` (or individual `VITE_FLAG_*=false`) and redeploy, or click **Reset to Defaults** in `/settings`.
- **Backend:** Set `DISABLE_ALL_V2_FLAGS=true` in `backend/.env` and restart Uvicorn — all `/api/v2/*` endpoints immediately return `403 Feature disabled`.
- Active split reservations already accepted can still be completed or cancelled safely via `confirm_partial_pickup` / `confirm_partial_redistribution` / `cancel_partial_reservation`.

## 2. Git Checkpoint Rollback
- Pure v1 checkpoint: branch `main` at commit `b24d916` (tag `annasetu-v1-stable`).
- Pre-hardening v2 checkpoint: branch `feature/annasetu-v2` at commit `6f0a7c3` (tag `annasetu-v2-pre-hardening`).

## 3. Database Migration Safety
- Migrations `009`–`013` are additive and non-destructive. Keeping v2 flags `false` disables v2 UI/API entry points while preserving existing v1 tables, RPCs, and records. Never run `DROP TABLE` against production data.
