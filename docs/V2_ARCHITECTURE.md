# AnnaSetu v2 Architecture

AnnaSetu v2 extends the stable v1 core incrementally via feature-flagged UI modules (`frontend/src/features/`), versioned FastAPI routers (`/api/v2/*`), and additive PostgreSQL migrations (`009`–`011`).

## Key Architectural Upgrades
1. **Whole vs. Split Booking Isolation**: Legacy `collections` + `approve_collection_request()` remain untouched for `allocation_mode = 'whole'`. Split donations (`allocation_mode = 'split'`) use `split_allocation_requests`, `split_allocations`, and `approve_partial_collection()` with `FOR UPDATE` locking + cross-listing capacity checks + Google OR-Tools MIP optimisation.
2. **Genuine ML Forecasting (`backend/app/ml/`)**: Chronological split, leakage-free lagged features, comparison of Rolling Baseline vs RandomForest vs XGBoost, persisted via `joblib`.
3. **OR-Tools VRPTW Routing (`routing_service.py`, `route_optimisation_service.py`)**: OSRM road-leg integration with Haversine fallback and OR-Tools time-window + capacity constraint solver.
4. **Role & Ecosystem Separation**: Expands roles (`volunteer`, `recovery_partner`, `admin`) while blocking admin self-assignment in `handle_new_user()`, isolating circular organic recovery (`recovery_listings`) from human food redistribution, and minting public-safe QR passports (`get_public_food_passport`).

