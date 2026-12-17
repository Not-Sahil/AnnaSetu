# AnnaSetu v2 Changelog & Test Report

## Changelog Summary
- **Stage 0:** Added `feature/annasetu-v2` branch, `docs/V1_BASELINE_REPORT.md`, and 19 centralised feature flags in `frontend/src/config/featureFlags.ts` + `backend/app/utils/feature_flags.py`.
- **Stage 1:** Added `get_public_impact_charts()`, donor-side collector recommendations (`DonorListingDetailPage.tsx`), `expire_stale_listings()` reserved-expiry hardening + FastAPI `scheduler_service.py`, and 5-attempt pickup code lock (`009`).
- **Stage 2:** Added Smart Split Donation & Google OR-Tools MIP optimiser (`010`, `allocation_service.py`, `DonorAllocationPage.tsx`), Emergency SOS Rescue (`rescue_service.py`, `DonorRescueCenterPage.tsx`), Demand Intelligence & Heatmap (`demand_service.py`, `DemandIntelligencePages.tsx`), and Digital Food Passport & QR traceability (`FoodPassportPage.tsx`).
- **Stage 3:** Added genuine ML surplus forecasting pipeline (`backend/app/ml/`, `XGBoost` + `RandomForest`, `DonorForecastPage.tsx`), OR-Tools VRPTW + OSRM routing (`routing_service.py`, `route_optimisation_service.py`, `CollectorRoutePlannerPage.tsx`), and net-benefit sustainability analytics (`advanced_impact_service.py`).
- **Stage 4 & 5:** Added Admin verification portal, Volunteer rescue network, Zero-waste circular recovery partners, Recurring donation drafts, Event rescue planning (`011`), Multilingual AI Copilot (EN/HI/MR + voice fallback), `react-i18next` i18n, `vite-plugin-pwa`, Web Push & offline draft helpers, Cold-chain temperature logs, and Corporate CSR portal.
- **Stage 6:** Added `/demo/v2` ("The Great Indian Wedding Food Rescue"), v2 backend & frontend test suites, and complete v2 documentation.

