# AnnaSetu v2 ML Model Card — Surplus Food Forecaster

- **Task:** Regression predicting upcoming surplus food portions (`surplus_quantity`) for donor organisations.
- **Dataset:** Reproducible synthetic dataset (`backend/app/ml/data/generate_synthetic.py`, 6 org types, 180 days, weekday/weekend/holiday/event effects + noise). Clearly disclosed as synthetic; real donors can upload historical CSV records via `/api/v2/forecasting/upload-csv`.
- **Leakage Prevention:** Strictly excludes same-day sales/surplus; uses only advance-known planning inputs (`meals_prepared`, `expected_demand`, `event_type`, `is_holiday`, `day_of_week`) and chronologically shifted lags (`surplus_lag_1`, `surplus_lag_7`, `rolling_7d_surplus_mean`).
- **Candidate Models Compared (Chronological 70/15/15 Split):**
  1. Historical 7-day rolling average baseline
  2. `RandomForestRegressor` (`scikit-learn`)
  3. `XGBoostRegressor` (`xgboost`)
- **Selection Criterion:** Lowest validation MAE; evaluated on held-out chronological test split (MAE & RMSE reported in `/api/v2/forecasting/model-info`).
- **Limitations:** Trained on synthetic data; forecasts never auto-publish confirmed donations.

