# AnnaSetu v2 Rollback & Recovery Guide

## 1. Instant Feature Flag Rollback (Zero Downtime)
- **Frontend:** Set `VITE_DISABLE_ALL_V2_FLAGS=true` (or individual `VITE_FLAG_*=false`) and redeploy, or reset overrides in `/settings`.
- **Backend:** Set `DISABLE_ALL_V2_FLAGS=true` in `backend/.env` and restart Uvicorn — all `/api/v2/*` endpoints immediately return `403 Feature disabled`.
- Active split reservations already accepted can still be completed or cancelled safely via `confirm_partial_pickup` / `confirm_partial_redistribution` / `cancel_partial_reservation`.

## 2. Application Checkpoint Rollback
- Branch checkpoint: `main` at commit `b24d916` (*Stable AnnaSetu v1 checkpoint*).
- `git checkout main` restores the pure v1 codebase without touching database records.

## 3. Database Migration Rollback Rules
- Migrations `009`, `010`, and `011` are additive; retaining new tables/columns while disabling v2 flags is the safest rollback strategy so no newly created user records are lost.
- Never run `DROP TABLE` on tables containing production user data without explicit backup and approval.

