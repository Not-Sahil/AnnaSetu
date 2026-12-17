# AnnaSetu v2 Guided Demo Guide (`/demo/v2`)

Scenario: **The Great Indian Wedding Food Rescue** (300 vegetarian meals split across 3 NGOs).

1. Enable v2 flags locally in `/settings` (or via `VITE_FLAG_*` env vars) and open `/demo/v2`.
2. Inspect **Step 1** (`/donor/forecast`) and **Step 2** (`/donor/event-rescue`).
3. Click **Publish 300-Meal Split Donation** (Steps 3–6).
4. Click **Run 3-NGO Split & Lock Test** (Steps 7–12) — allocates 120 + 100 + 80 = 300 meals (100% utilisation) and proves a 4th request is rejected.
5. Inspect `/demand-map` and `/collector/route-planner` (Steps 8 & 16).
6. Click **Complete Deliveries & Mint Passports** (Steps 17–22) and open any `/passport/ASP-...` link to inspect the QR passport and download the receipt.
7. Visit `/donor/waste-recovery` to demonstrate separated organic waste recovery.

