import io
from typing import Any, Dict
import pandas as pd

from app.ml.data.generate_synthetic import generate_synthetic_surplus_dataset
from app.ml.prediction.forecaster import (
    detect_waste_prevention_patterns,
    get_synthetic_history,
    load_or_train_forecaster,
    predict_upcoming_surplus,
)
from app.ml.preprocessing.features import validate_operations_dataframe


def parse_and_validate_csv(csv_bytes: bytes) -> Dict[str, Any]:
    try:
        df = pd.read_csv(io.BytesIO(csv_bytes))
    except Exception as exc:
        return {"valid": False, "errors": [f"Unable to parse CSV: {exc}"], "rows": 0}

    ok, errors = validate_operations_dataframe(df)
    if not ok:
        return {"valid": False, "errors": errors, "rows": len(df)}

    patterns = detect_waste_prevention_patterns(df)
    return {
        "valid": True,
        "errors": [],
        "rows": len(df),
        "sample_preview": df.head(5).to_dict(orient="records"),
        "recommendations": patterns,
    }


def get_forecast_history(organisation_type: str = "Restaurant", limit: int = 30) -> Dict[str, Any]:
    rows = get_synthetic_history(organisation_type=organisation_type, limit=limit)
    return {
        "source": "synthetic_demonstration_dataset",
        "disclaimer": "Synthetic demonstration history — real donors should upload CSV operational history.",
        "records": rows,
    }


def get_model_info() -> Dict[str, Any]:
    bundle = load_or_train_forecaster()
    return bundle["metadata"]


def get_recommendations(organisation_type: str = "Bakery") -> Dict[str, Any]:
    df = generate_synthetic_surplus_dataset(days=90, seed=42)
    scoped = df[df["organisation_type"] == organisation_type]
    return {
        "organisation_type": organisation_type,
        "source": "synthetic_demonstration_dataset",
        "recommendations": detect_waste_prevention_patterns(scoped),
        "note": "Advisory insights only — never alters business preparation schedules automatically.",
    }


def run_forecast(payload: Dict[str, Any]) -> Dict[str, Any]:
    return predict_upcoming_surplus(**payload)

