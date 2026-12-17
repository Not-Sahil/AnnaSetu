from typing import Any, Dict, List
from datetime import datetime, timezone
from app.utils.validation import parse_iso_datetime

REQUIRED_SAFETY_KEYS = [
    "handled_hygienically",
    "appropriately_packaged",
    "storage_conditions_disclosed",
    "preparation_time_provided",
    "safe_consume_by_provided",
    "allergens_disclosed",
    "refrigeration_disclosed",
    "not_visibly_spoiled",
    "within_applicable_safety_limits",
]


def evaluate_safety_screening(
    listing: Dict[str, Any],
    checklist_data: Dict[str, bool] | None = None,
    collector_refrigeration: bool | None = None,
    now: datetime | None = None,
) -> Dict[str, Any]:
    """
    Evaluate structured food safety screening state.
    Important: Screening outcomes indicate declaration & operational compatibility only.
    They never certify food as independently safe.
    """
    current_time = now or datetime.now(timezone.utc)
    safe_consume_by = parse_iso_datetime(listing["safe_consume_by"])
    pickup_end = parse_iso_datetime(listing["pickup_end"])

    reasons: List[str] = []

    if safe_consume_by <= current_time or listing.get("status") == "expired":
        return {
            "outcome": "expired_or_blocked",
            "label": "Expired or blocked",
            "eligible": False,
            "reasons": ["Declared safe-consume-by deadline has passed."],
            "disclaimer": "Food handling declarations do not constitute independent food safety certification.",
        }

    if pickup_end <= current_time or (safe_consume_by - current_time).total_seconds() < 900:
        return {
            "outcome": "collection_window_insufficient",
            "label": "Collection window insufficient",
            "eligible": False,
            "reasons": ["Remaining collection window is under 15 minutes or has closed."],
            "disclaimer": "Food handling declarations do not constitute independent food safety certification.",
        }

    if listing.get("refrigeration_required") and collector_refrigeration is False:
        return {
            "outcome": "handling_requirements_incompatible",
            "label": "Handling requirements incompatible",
            "eligible": False,
            "reasons": ["Listing requires refrigeration, which collector profile lacks."],
            "disclaimer": "Food handling declarations do not constitute independent food safety certification.",
        }

    checklist = checklist_data or {}
    missing_items = [key for key in REQUIRED_SAFETY_KEYS if not checklist.get(key, False)]

    if missing_items or not listing.get("storage_conditions"):
        if missing_items:
            reasons.append(f"Missing {len(missing_items)} required food handling declaration(s).")
        if not listing.get("storage_conditions"):
            reasons.append("Storage conditions must be disclosed.")
        return {
            "outcome": "additional_information_required",
            "label": "Additional information required",
            "eligible": False,
            "reasons": reasons,
            "disclaimer": "Food handling declarations do not constitute independent food safety certification.",
        }

    return {
        "outcome": "declaration_complete",
        "label": "Declaration complete",
        "eligible": True,
        "reasons": ["All required donor handling declarations and disclosures are complete."],
        "disclaimer": "Food handling declarations do not constitute independent food safety certification.",
    }

