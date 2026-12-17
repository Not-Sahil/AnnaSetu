from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

from app.services.distance_service import conservative_travel_minutes
from app.services.matching_service import evaluate_match
from app.utils.validation import parse_iso_datetime


class RescueFeasibilityResult(BaseModel):
    listing_id: str
    feasible: bool
    recommended_sos: bool
    reason: str
    remaining_minutes: int
    latest_feasible_pickup_at: Optional[str] = None
    ranked_collectors: List[Dict[str, Any]] = []


def evaluate_sos_rescue(
    listing: Dict[str, Any],
    collectors: List[Dict[str, Any]],
    redistribution_buffer_minutes: int = 20,
    now: Optional[datetime] = None,
) -> RescueFeasibilityResult:
    """
    Determine if Emergency SOS Food Rescue can feasibly be activated
    without violating declared safe-consume-by deadlines or pickup windows.
    """
    current_time = now or datetime.now(timezone.utc)
    safe_dt = parse_iso_datetime(listing["safe_consume_by"])
    pickup_end_dt = parse_iso_datetime(listing["pickup_end"])
    effective_deadline = min(safe_dt, pickup_end_dt)
    remaining_mins = int((effective_deadline - current_time).total_seconds() // 60)

    if listing.get("status") not in ("available",):
        return RescueFeasibilityResult(
            listing_id=str(listing.get("id", "")),
            feasible=False,
            recommended_sos=False,
            reason=f"Listing status is '{listing.get('status')}' and not open for rescue.",
            remaining_minutes=max(0, remaining_mins),
        )

    if remaining_mins < 20:
        return RescueFeasibilityResult(
            listing_id=str(listing.get("id", "")),
            feasible=False,
            recommended_sos=False,
            reason="Insufficient remaining safe time (<20 minutes) for safe collection and redistribution.",
            remaining_minutes=max(0, remaining_mins),
        )

    ranked: List[Dict[str, Any]] = []
    for col in collectors:
        m = evaluate_match(listing=listing, collector=col, now=current_time)
        if not m.eligible:
            continue
        dist = m.approximate_distance_km or 0.0
        needed_mins = conservative_travel_minutes(dist) + redistribution_buffer_minutes
        if remaining_mins >= needed_mins or remaining_mins >= conservative_travel_minutes(dist):
            ranked.append(
                {
                    "collector_id": col.get("collector_id") or col.get("id"),
                    "organisation_name": col.get("organisation_name", "Collector"),
                    "score": m.score,
                    "approximate_distance_km": m.approximate_distance_km,
                    "reasons": m.reasons,
                }
            )

    ranked.sort(key=lambda r: r["score"], reverse=True)
    latest_pickup = effective_deadline - timedelta(minutes=redistribution_buffer_minutes)
    is_urgent_window = remaining_mins <= 90

    return RescueFeasibilityResult(
        listing_id=str(listing.get("id", "")),
        feasible=len(ranked) > 0,
        recommended_sos=len(ranked) > 0 and is_urgent_window,
        reason=(
            f"Found {len(ranked)} feasible collector(s) within remaining {remaining_mins} minute window."
            if ranked
            else "No compatible collectors can safely reach this donation within the remaining window."
        ),
        remaining_minutes=remaining_mins,
        latest_feasible_pickup_at=latest_pickup.isoformat(),
        ranked_collectors=ranked,
    )

