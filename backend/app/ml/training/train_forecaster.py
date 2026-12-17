"""
Chronological model training, evaluation, comparison (Baseline vs RandomForest vs XGBoost),
and artifact persistence via joblib.
"""
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict
import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from xgboost import XGBRegressor

from app.ml.data.generate_synthetic import generate_synthetic_surplus_dataset
from app.ml.preprocessing.features import FEATURE_COLUMNS, build_leakage_free_features

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
ARTIFACT_PATH = MODEL_DIR / "surplus_forecaster.joblib"


def train_and_evaluate(days: int = 180) -> Dict[str, Any]:
    raw_df = generate_synthetic_surplus_dataset(days=days, seed=42)
    feat_df = build_leakage_free_features(raw_df)

    # Strict chronological split across dates (70% train, 15% val, 15% test)
    unique_dates = sorted(feat_df["date_dt"].unique())
    train_cutoff = unique_dates[int(len(unique_dates) * 0.70)]
    val_cutoff = unique_dates[int(len(unique_dates) * 0.85)]

    train_df = feat_df[feat_df["date_dt"] <= train_cutoff]
    val_df = feat_df[(feat_df["date_dt"] > train_cutoff) & (feat_df["date_dt"] <= val_cutoff)]
    test_df = feat_df[feat_df["date_dt"] > val_cutoff]

    X_train, y_train = train_df[FEATURE_COLUMNS], train_df["surplus_quantity"]
    X_val, y_val = val_df[FEATURE_COLUMNS], val_df["surplus_quantity"]
    X_test, y_test = test_df[FEATURE_COLUMNS], test_df["surplus_quantity"]

    # 1. Historical Rolling-Average Baseline
    baseline_pred = X_test["rolling_7d_surplus_mean"].to_numpy()
    baseline_mae = float(mean_absolute_error(y_test, baseline_pred))
    baseline_rmse = float(root_mean_squared_error(y_test, baseline_pred))

    # 2. Random Forest Regressor
    rf = RandomForestRegressor(n_estimators=120, max_depth=8, random_state=42)
    rf.fit(X_train, y_train)
    rf_val_mae = float(mean_absolute_error(y_val, rf.predict(X_val)))
    rf_test_pred = rf.predict(X_test)
    rf_mae = float(mean_absolute_error(y_test, rf_test_pred))
    rf_rmse = float(root_mean_squared_error(y_test, rf_test_pred))

    # 3. XGBoost Regressor
    xgb = XGBRegressor(
        n_estimators=140,
        max_depth=4,
        learning_rate=0.07,
        subsample=0.9,
        random_state=42,
        verbosity=0,
    )
    xgb.fit(X_train, y_train)
    xgb_val_mae = float(mean_absolute_error(y_val, xgb.predict(X_val)))
    xgb_test_pred = xgb.predict(X_test)
    xgb_mae = float(mean_absolute_error(y_test, xgb_test_pred))
    xgb_rmse = float(root_mean_squared_error(y_test, xgb_test_pred))

    # Select best model on validation MAE (avoiding test-set selection bias)
    if xgb_val_mae <= rf_val_mae:
        best_name = "XGBoostRegressor"
        best_model = xgb
        best_mae = xgb_mae
        best_rmse = xgb_rmse
    else:
        best_name = "RandomForestRegressor"
        best_model = rf
        best_mae = rf_mae
        best_rmse = rf_rmse

    metadata = {
        "selected_model": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "data_source": "synthetic_demonstration_dataset",
        "disclaimer": (
            "Trained on synthetic multi-donor food operations data for demonstration. "
            "Do not claim production accuracy without real donor operational history."
        ),
        "feature_columns": FEATURE_COLUMNS,
        "splits": {"train_rows": len(train_df), "val_rows": len(val_df), "test_rows": len(test_df)},
        "metrics": {
            "baseline_rolling_avg": {"mae": round(baseline_mae, 2), "rmse": round(baseline_rmse, 2)},
            "random_forest": {"mae": round(rf_mae, 2), "rmse": round(rf_rmse, 2)},
            "xgboost": {"mae": round(xgb_mae, 2), "rmse": round(xgb_rmse, 2)},
            "selected_test_mae": round(best_mae, 2),
            "selected_test_rmse": round(best_rmse, 2),
        },
    }

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": best_model, "metadata": metadata}, ARTIFACT_PATH)
    return metadata


if __name__ == "__main__":
    print(train_and_evaluate())

