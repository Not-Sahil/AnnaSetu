from datetime import date, timedelta
from typing import Any, Dict, List
import joblib
import pandas as pd

from app.ml.data.generate_synthetic import generate_synthetic_surplus_dataset
from app.ml.preprocessing.features import (
    CAT_MAP,
    EVENT_MAP,
    FEATURE_COLUMNS,
    ORG_MAP,
    SEASON_MAP,
)
from app.ml.training.train_forecaster import ARTIFACT_PATH, train_and_evaluate


def load_or_train_forecaster() -> Dict[str, Any]:
    if not ARTIFACT_PATH.exists():
        train_and_evaluate()
    return joblib.load(ARTIFACT_PATH)


def predict_upcoming_surplus(
    organisation_type: str = "Restaurant",
    food_category: str = "cooked_meals",
    meals_prepared: float = 200.0,
    expected_demand: float = 170.0,
    recent_surplus_avg: float = 22.0,
    horizon_days: int = 7,
    event_type: str = "none",
    is_holiday: bool = False,
    season: str = "winter",
) -> Dict[str, Any]:
    bundle = load_or_train_forecaster()
    model = bundle["model"]
    meta = bundle["metadata"]
    mae = float(meta["metrics"]["selected_test_mae"])

    start = date.today()
    predictions: List[Dict[str, Any]] = []
    rolling_lag = recent_surplus_avg

    for i in range(horizon_days):
        target_date = start + timedelta(days=i)
        dow = target_date.weekday()
        row = pd.DataFrame(
            [
                {
                    "day_of_week": dow,
                    "is_weekend": 1 if dow >= 5 else 0,
                    "is_holiday": 1 if (is_holiday and i == 0) else 0,
                    "meals_prepared": meals_prepared,
                    "expected_demand": expected_demand,
                    "planned_buffer": meals_prepared - expected_demand,
                    "surplus_lag_1": rolling_lag,
                    "surplus_lag_7": recent_surplus_avg,
                    "rolling_7d_surplus_mean": (rolling_lag + recent_surplus_avg) / 2.0,
                    "org_type_code": ORG_MAP.get(organisation_type, 0),
                    "category_code": CAT_MAP.get(food_category, 0),
                    "event_code": EVENT_MAP.get(event_type if i == 0 else "none", 0),
                    "season_code": SEASON_MAP.get(season, 2),
                }
            ]
        )[FEATURE_COLUMNS]

        pred = max(0.0, round(float(model.predict(row)[0]), 1))
        rolling_lag = pred
        predictions.append(
            {
                "date": target_date.isoformat(),
                "day_name": target_date.strftime("%a"),
                "predicted_surplus_portions": pred,
                "lower_bound": max(0.0, round(pred - mae, 1)),
                "upper_bound": round(pred + mae, 1),
                "expected_potential_meals": pred,
            }
        )

    return {
        "predictions": predictions,
        "model_info": meta,
        "is_confirmed_listing": False,
        "notice": "Forecast only — confirm actual prepared food & safety declarations before publishing.",
    }


def detect_waste_prevention_patterns(df: pd.DataFrame) -> List[Dict[str, str]]:
    """Identify recurring weekday surplus spikes without modifying business schedules automatically."""
    if df.empty or "surplus_quantity" not in df.columns:
        return []
    work = df.copy()
    work["date_dt"] = pd.to_datetime(work["date"])
    work["day_name"] = work["date_dt"].dt.day_name()
    overall_mean = float(work["surplus_quantity"].mean())
    by_day = work.groupby("day_name")["surplus_quantity"].mean()

    recommendations: List[Dict[str, str]] = []
    for day_name, mean_val in by_day.items():
        if mean_val > overall_mean * 1.18:
            recommendations.append(
                {
                    "pattern": f"Recurring higher surplus on {day_name}s (avg {mean_val:.1f} vs overall {overall_mean:.1f})",
                    "recommendation": (
                        f"Review batch prep quantities on {day_name}s and pre-schedule standby collector capacity."
                    ),
                }
            )
    return recommendations[:3]


def get_synthetic_history(organisation_type: str = "Restaurant", limit: int = 30) -> List[Dict[str, Any]]:
    df = generate_synthetic_surplus_dataset(days=90, seed=42)
    filtered = df[df["organisation_type"] == organisation_type]
    if filtered.empty:
        filtered = df
    return filtered.tail(limit).to_dict(orient="records")

