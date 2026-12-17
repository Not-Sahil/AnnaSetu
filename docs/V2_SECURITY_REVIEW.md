# AnnaSetu v2 Security Review (Post-Migration Hardening)

## 1. Confirmed Findings & Hardening Resolutions

1. **Pickup Verification Attempt Counter Rollback (`009` & `010` -> Resolved in `013`):**
   - *Vulnerability:* `confirm_collection_pickup()` (`009`) and `confirm_partial_pickup()` (`010`) incremented `pickup_code_attempts` and immediately executed `RAISE EXCEPTION`, causing PostgreSQL to roll back the attempt-counter update so the 5-attempt brute-force lock could never trigger.
   - *Fix (`013_v2_pickup_verification_hardening.sql`):* Both RPCs lock rows with `FOR UPDATE`, check participant authorisation first (`42501`), enforce active lockout (`pickup_code_attempts >= 5`) *before* code/QR verification so valid credentials cannot bypass an active lock, atomically increment `pickup_code_attempts`, record safe audit logs (no plaintext codes or hashes), and return structured JSONB (`verified: false, locked, attempts_used, attempts_remaining, error`) without raising an exception so PostgreSQL commits the attempt count. Frontend (`dataService.ts`, `v2DataService.ts`) and mock sandboxes enforce the structured response cleanly.
   - *Code Reissue Recovery:* Added `reissue_collection_pickup_code()` and `reissue_partial_pickup_credentials()` (`donor`-only, `'reserved'` + non-expired only), invalidating prior hashes, resetting attempts to `0`, and returning new credentials once to the authorised donor without logging secrets.

2. **Missing `service_role` Table Grants & `011` Explicit Grants (Discovered Live -> Resolved in `013`):**
   - Live probing revealed `42501 permission denied` for `SUPABASE_SERVICE_ROLE_KEY` on all 22 tables created in `010` & `011`. Migration `013` restores explicit `GRANT ALL ON ALL TABLES / ROUTINES IN SCHEMA public TO service_role` plus explicit `authenticated` table/RPC grants for `011` & `013`.

3. **Admin Verification Blocked by Immutable Profile Trigger (`002` + `011` -> Resolved in `012`):**
   - `guard_profile_immutable_columns()` blocked updates changing `verification_status` even inside `SECURITY DEFINER` RPC `admin_set_verification_status()`. Migration `012` permits `annasetu.trusted_rpc = '1'` and hardens `admin_set_verification_status()` caller validation.

4. **Verification Documents & User Reports Self-Approval RLS Gap (`011` -> Resolved in `013`):**
   - `verif_docs_owner_or_admin` and `reports_owner_or_admin` used `FOR ALL` with `WITH CHECK (user_id = auth.uid())`, permitting owners to update `review_status`/`status` while blocking admin updates. Migration `013` splits them into scoped `SELECT`, `INSERT` (forced `'pending_review'`/`'open'`), and `admin`-only `UPDATE` policies.

5. **Whole vs. Split Cross-Mode Mutual Exclusion (`006`/`008` vs `010` -> Resolved in `012` & `013`):**
   - Migration `012` restricts `is_listing_available_for_request()` and `approve_collection_request()` to `allocation_mode = 'whole'` with zero active `split_allocations`, and restores `food_listings` RLS `SELECT` visibility for split collectors.
   - Migration `013` hardens `guard_listing_lifecycle()` to block `allocation_mode` or critical field tampering once active whole collections or `split_allocations` exist.

## 2. SECURITY DEFINER Audit Summary
All `SECURITY DEFINER` RPCs use `SET search_path = public, pg_temp`, authenticate `auth.uid()` (except intentionally public aggregate/lookup functions `get_public_impact_summary`, `get_public_impact_charts`, `get_public_food_passport`, and internal trigger/scheduler functions), validate actor ownership/role, and avoid leaking credentials or PII.
