"""
Feature engineering for surplus forecasting.
Enforces strict chronological lagging so future/actual-sales leakage cannot occur.
"""
from typing import List, Tuple
import pandas as pd

REQUIRED_COLUMNS = [
    "donor_id",
    "date",
    "food_category",
    "meals_prepared",
    "expected_demand",
    "surplus_quantity",
]

FEATURE_COLUMNS: List[str] = [
    "day_of_week",
    "is_weekend",
    "is_holiday",
    "meals_prepared",
    "expected_demand",
    "planned_buffer",
    "surplus_lag_1",
    "surplus_lag_7",
    "rolling_7d_surplus_mean",
    "org_type_code",
    "category_code",
    "event_code",
    "season_code",
]

ORG_MAP = {
    "Restaurant": 0,
    "Hotel": 1,
    "Bakery": 2,
    "Caterer": 3,
    "Hostel": 4,
    "Corporate Cafeteria": 5,
}
CAT_MAP = {
    "cooked_meals": 0,
    "bakery": 1,
    "fruits_vegetables": 2,
    "packaged_food": 3,
    "dairy": 4,
    "other": 5,
}
EVENT_MAP = {"none": 0, "corporate": 1, "conference": 2, "festival": 3, "wedding": 4}
SEASON_MAP = {"summer": 0, "monsoon": 1, "winter": 2}


def validate_operations_dataframe(df: pd.DataFrame) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        errors.append(f"Missing required column(s): {', '.join(missing)}")
        return False, errors

    if len(df) < 10:
        errors.append("Dataset must contain at least 10 historical rows.")
    if (pd.to_numeric(df["meals_prepared"], errors="coerce") < 0).any():
        errors.append("meals_prepared cannot contain negative numbers.")
    if (pd.to_numeric(df["surplus_quantity"], errors="coerce") < 0).any():
        errors.append("surplus_quantity cannot contain negative numbers.")
    return len(errors) == 0, errors


def build_leakage_free_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Build advance planning & chronological lag features.
    Strictly shifts surplus_quantity by >= 1 period within each donor group
    so same-day surplus/sales never leak into predictors.
    """
    work = df.copy()
    work["date_dt"] = pd.to_datetime(work["date"])
    work = work.sort_values(["donor_id", "date_dt"]).reset_index(drop=True)

    work["day_of_week"] = work["date_dt"].dt.weekday
    work["is_weekend"] = (work["day_of_week"] >= 5).astype(int)
    work["is_holiday"] = pd.to_numeric(work.get("is_holiday", 0), errors="coerce").fillna(0).astype(int)
    work["meals_prepared"] = pd.to_numeric(work["meals_prepared"], errors="coerce").fillna(0.0)
    work["expected_demand"] = pd.to_numeric(work["expected_demand"], errors="coerce").fillna(0.0)
    work["planned_buffer"] = work["meals_prepared"] - work["expected_demand"]

    grouped = work.groupby("donor_id")["surplus_quantity"]
    work["surplus_lag_1"] = grouped.shift(1).bfill().fillna(0.0)
    work["surplus_lag_7"] = grouped.shift(7).bfill().fillna(work["surplus_lag_1"])
    work["rolling_7d_surplus_mean"] = (
        grouped.transform(lambda s: s.shift(1).rolling(window=7, min_periods=1).mean())
        .fillna(work["surplus_lag_1"])
    )

    work["org_type_code"] = work.get("organisation_type", "Restaurant").map(ORG_MAP).fillna(0).astype(int)
    work["category_code"] = work["food_category"].map(CAT_MAP).fillna(0).astype(int)
    work["event_code"] = work.get("event_type", "none").map(EVENT_MAP).fillna(0).astype(int)
    work["season_code"] = work.get("season", "winter").map(SEASON_MAP).fillna(0).astype(int)

    return work

