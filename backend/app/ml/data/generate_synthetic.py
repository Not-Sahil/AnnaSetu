"""
Reproducible synthetic donor surplus dataset generator for AnnaSetu v2 ML demonstration.
Explicitly labelled synthetic data — never mixed with real donor records.
"""
from datetime import date, timedelta
import numpy as np
import pandas as pd

ORG_PROFILES = [
    ("syn-restaurant-1", "Restaurant", "cooked_meals", 180.0, 22.0),
    ("syn-hotel-1", "Hotel", "cooked_meals", 320.0, 38.0),
    ("syn-bakery-1", "Bakery", "bakery", 140.0, 16.0),
    ("syn-caterer-1", "Caterer", "cooked_meals", 400.0, 52.0),
    ("syn-hostel-1", "Hostel", "cooked_meals", 260.0, 24.0),
    ("syn-cafeteria-1", "Corporate Cafeteria", "cooked_meals", 290.0, 30.0),
]

EVENT_TYPES = ["none", "corporate", "wedding", "festival", "conference"]


def generate_synthetic_surplus_dataset(days: int = 180, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    start_date = date(2026, 6, 1)
    rows = []

    for org_id, org_type, category, base_prep, base_surplus in ORG_PROFILES:
        for d_idx in range(days):
            cur_date = start_date + timedelta(days=d_idx)
            dow = cur_date.weekday()  # 0=Mon .. 6=Sun
            is_weekend = 1 if dow >= 5 else 0
            is_holiday = 1 if (d_idx % 23 == 0) else 0
            month = cur_date.month
            season = "monsoon" if month in (6, 7, 8, 9) else ("winter" if month in (11, 12, 1, 2) else "summer")

            # Advance-known planning schedule inputs (no post-hoc leakage!)
            event_type = "none"
            if org_type == "Caterer" and is_weekend and rng.random() < 0.45:
                event_type = "wedding"
            elif org_type in ("Hotel", "Corporate Cafeteria") and dow in (2, 3, 4) and rng.random() < 0.25:
                event_type = "conference" if org_type == "Hotel" else "corporate"
            elif is_holiday:
                event_type = "festival"

            prep_mult = 1.0 + (0.25 if is_weekend else 0.0) + (0.35 if event_type in ("wedding", "festival") else 0.0)
            meals_prepared = round(base_prep * prep_mult + rng.normal(0, 12), 1)
            expected_demand = round(meals_prepared * (0.86 if org_type != "Bakery" else 0.88) + rng.normal(0, 6), 1)

            # Structural drivers of surplus (weekday bakery spikes on Monday, weekend caterers, holidays)
            monday_bakery_spike = 11.0 if (org_type == "Bakery" and dow == 0) else 0.0
            weekend_effect = 9.0 if is_weekend and org_type in ("Restaurant", "Hotel", "Caterer") else (-4.0 if is_weekend and org_type == "Corporate Cafeteria" else 0.0)
            event_effect = 24.0 if event_type == "wedding" else (12.0 if event_type in ("festival", "conference") else 0.0)
            holiday_effect = 8.0 if is_holiday else 0.0
            noise = float(rng.normal(0, 4.2))

            surplus_qty = max(
                0.0,
                round(
                    base_surplus * 0.65
                    + max(0.0, meals_prepared - expected_demand) * 0.42
                    + monday_bakery_spike
                    + weekend_effect
                    + event_effect
                    + holiday_effect
                    + noise,
                    1,
                ),
            )

            rows.append(
                {
                    "donor_id": org_id,
                    "organisation_type": org_type,
                    "date": cur_date.isoformat(),
                    "day_of_week": dow,
                    "food_category": category,
                    "meals_prepared": max(20.0, meals_prepared),
                    "expected_demand": max(10.0, expected_demand),
                    "surplus_quantity": surplus_qty,
                    "surplus_unit": "portions",
                    "event_type": event_type,
                    "is_holiday": is_holiday,
                    "season": season,
                    "is_synthetic": True,
                }
            )

    return pd.DataFrame(rows)

