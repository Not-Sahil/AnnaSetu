# AnnaSetu v2 Security Review

- **Role Escalation Prevention:** `handle_new_user()` in `011` explicitly rejects `'admin'` during public registration (`IF v_role NOT IN ('donor', 'collector', 'volunteer', 'recovery_partner')`). `admin_set_verification_status()` verifies `role = 'admin'` server-side.
- **Double-Booking & Capacity Overbooking Prevention:** `collections` keeps `idx_collections_one_active_per_listing` for whole mode. Split mode locks `food_listings FOR UPDATE` inside `approve_partial_collection()`, verifies remaining quantity, and checks active reserved totals across both `collections` and `split_allocations` against `collector_preferences.maximum_collection_capacity`.
- **Pickup Code Brute-Force Protection:** `009` and `010` lock pickup code / QR verification after 5 invalid attempts (`pickup_code_attempts >= 5`).
- **Digital Food Passport Privacy:** `get_public_food_passport()` omits `pickup_code_hash`, `pickup_qr_token_hash`, phone numbers, and street addresses.
- **Copilot & Vision Safety:** Copilot never fabricates expiry/allergens or auto-publishes; image suggestions explicitly disclaim food safety/expiry/weight inference.
- **PWA Cache Hygiene:** `vite-plugin-pwa` workbox configuration uses `runtimeCaching: []` so authenticated Supabase responses are never cached blindly.

