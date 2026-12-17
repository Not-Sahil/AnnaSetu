# AnnaSetu v2 Database Migrations

All v2 migrations are strictly additive and sequential after `008`:

1. `supabase/migrations/009_v2_stage1_public_charts_and_security.sql`
   - Adds `collections.pickup_code_attempts`, `get_public_impact_charts()`, enhanced `expire_stale_listings()`, and 5-attempt brute-force lock in `confirm_collection_pickup()`.
2. `supabase/migrations/010_v2_stage2_core_innovations.sql`
   - Adds `food_listings.allocation_mode` (`whole` | `split`) & `minimum_claim_quantity`, `split_allocation_requests`, `split_allocations`, `allocation_audit_logs`, `rescue_events`, `rescue_alerts`, `rescue_responses`, `demand_records`, `demand_allocations`, `demand_snapshots`, `passport_events`, and atomic split/passport RPCs.
3. `supabase/migrations/011_v2_stage4_and_stage5_ecosystem.sql`
   - Expands `profiles.role` (blocking `admin` on signup), adds verification documents (+ private `verification-docs` bucket), volunteer transport tables + `claim_transport_task()`, circular recovery tables, recurring schedules, event rescue plans, temperature observations, push subscriptions, and CSR records.

**Important:** Migrations `009`, `010`, and `011` were created and validated in the repository; they have **not** been executed automatically against the user's live Supabase project. Run them sequentially in Supabase SQL Editor on staging/dev before enabling the corresponding v2 flags.

