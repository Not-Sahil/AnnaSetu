from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from app.config import Settings
from app.services.distance_service import conservative_travel_minutes, haversine_km
from app.utils.validation import parse_iso_datetime


class MatchingWeights(BaseModel):
    geographic_proximity: float = Field(default=0.35, ge=0.0, le=1.0)
    time_feasibility: float = Field(default=0.25, ge=0.0, le=1.0)
    demand_compatibility: float = Field(default=0.20, ge=0.0, le=1.0)
    capacity_compatibility: float = Field(default=0.10, ge=0.0, le=1.0)
    category_dietary: float = Field(default=0.10, ge=0.0, le=1.0)


class MatchCandidateResult(BaseModel):
    listing_id: Optional[str] = None
    collector_id: Optional[str] = None
    eligible: bool
    exclusion_reasons: List[str] = Field(default_factory=list)
    score: float = Field(default=0.0, ge=0.0, le=100.0)
    approximate_distance_km: Optional[float] = None
    remaining_minutes: int = 0
    urgency_level: str
    demand_compatibility_score: float = 0.0
    capacity_compatibility_score: float = 0.0
    reasons: List[str] = Field(default_factory=list)
    score_type: str = "deterministic_weighted_compatibility"


def compute_urgency_level(safe_consume_by: datetime, now: datetime) -> str:
    remaining_hours = (safe_consume_by - now).total_seconds() / 3600.0
    if remaining_hours <= 0:
        return "expired"
    if remaining_hours <= 1.0:
        return "urgent"
    if remaining_hours <= 3.0:
        return "priority"
    return "normal"


def _effective_quantity_for_capacity(listing: Dict[str, Any]) -> float:
    """Use explicit weight_kg when provided, otherwise raw quantity without silent kg fabrication."""
    if listing.get("weight_kg") is not None:
        return float(listing["weight_kg"])
    return float(listing.get("quantity", 0))


def evaluate_match(
    listing: Dict[str, Any],
    collector: Dict[str, Any],
    weights: Optional[MatchingWeights] = None,
    max_distance_km: float = 35.0,
    now: Optional[datetime] = None,
) -> MatchCandidateResult:
    """
    Deterministic, explainable matching engine.
    Applies hard eligibility filtering before calculating weighted compatibility (0-100).
    """
    current_time = now or datetime.now(timezone.utc)
    w = weights or MatchingWeights()

    safe_consume_by = parse_iso_datetime(listing["safe_consume_by"])
    pickup_end = parse_iso_datetime(listing["pickup_end"])
    remaining_seconds = (safe_consume_by - current_time).total_seconds()
    remaining_minutes = max(0, int(remaining_seconds // 60))
    urgency = compute_urgency_level(safe_consume_by, current_time)

    exclusions: List[str] = []

    # 1. Hard eligibility filters
    if listing.get("status") != "available":
        exclusions.append(f"Listing status is '{listing.get('status')}', not available.")

    if remaining_seconds <= 0 or pickup_end <= current_time:
        exclusions.append("Listing safe-consume-by deadline or pickup window has expired.")

    accepted_categories = collector.get("accepted_food_categories") or []
    listing_category = listing.get("category")
    if accepted_categories and listing_category not in accepted_categories:
        exclusions.append(f"Collector does not accept category '{listing_category}'.")

    accepted_dietary = collector.get("accepted_dietary_types") or []
    listing_dietary = listing.get("dietary_type")
    if accepted_dietary and listing_dietary not in accepted_dietary:
        exclusions.append(f"Collector dietary preferences exclude '{listing_dietary}'.")

    if listing.get("refrigeration_required") and not collector.get("refrigeration_available", False):
        exclusions.append("Listing requires refrigeration, which collector does not have available.")

    # Capacity check (compare weight_kg against capacity if units match or weight_kg is known)
    max_capacity = collector.get("maximum_collection_capacity")
    capacity_unit = collector.get("capacity_unit", "kg")
    listing_qty = float(listing.get("quantity", 0))
    listing_weight = listing.get("weight_kg")

    comparable_need: Optional[float] = None
    if capacity_unit == "kg" and listing_weight is not None:
        comparable_need = float(listing_weight)
    elif capacity_unit == listing.get("unit"):
        comparable_need = listing_qty

    if max_capacity is not None and comparable_need is not None and comparable_need > float(max_capacity):
        exclusions.append(
            f"Donation size ({comparable_need} {capacity_unit}) exceeds collector max capacity ({max_capacity} {capacity_unit})."
        )

    # Distance & conservative travel feasibility
    distance_km: Optional[float] = None
    l_lat, l_lon = listing.get("latitude"), listing.get("longitude")
    c_lat, c_lon = collector.get("latitude"), collector.get("longitude")
    if l_lat is not None and l_lon is not None and c_lat is not None and c_lon is not None:
        distance_km = haversine_km(float(l_lat), float(l_lon), float(c_lat), float(c_lon))
        if distance_km > max_distance_km:
            exclusions.append(
                f"Approximate straight-line distance ({distance_km} km) exceeds {max_distance_km} km limit."
            )
        conservative_mins = conservative_travel_minutes(distance_km)
        effective_deadline_mins = min(
            remaining_minutes,
            max(0, int((pickup_end - current_time).total_seconds() // 60)),
        )
        if effective_deadline_mins < conservative_mins:
            exclusions.append(
                f"Remaining pickup window ({effective_deadline_mins} min) may be insufficient for conservative transit estimate ({conservative_mins} min)."
            )
    elif remaining_minutes < 20:
        exclusions.append("Remaining collection time is under 20 minutes.")

    if exclusions:
        return MatchCandidateResult(
            listing_id=listing.get("id"),
            collector_id=collector.get("collector_id") or collector.get("id"),
            eligible=False,
            exclusion_reasons=exclusions,
            score=0.0,
            approximate_distance_km=distance_km,
            remaining_minutes=remaining_minutes,
            urgency_level=urgency,
        )

    # 2. Weighted compatibility scoring (0-100)
    reasons: List[str] = []

    # Proximity (0..1)
    if distance_km is not None:
        proximity_ratio = max(0.0, 1.0 - (distance_km / max_distance_km))
        reasons.append(f"Located approximately {distance_km} km away (straight-line)")
    else:
        proximity_ratio = 0.5
        reasons.append("Approximate location compatibility pending exact coordinates")

    # Remaining time & pickup feasibility (0..1)
    # Prioritize urgent rescues that are still conservatively reachable
    effective_window_mins = min(
        remaining_minutes,
        max(0, int((pickup_end - current_time).total_seconds() // 60)),
    )
    if effective_window_mins <= 60:
        time_ratio = 1.0
        reasons.append(f"Urgent rescue window ({effective_window_mins} min remaining) — high priority")
    elif effective_window_mins <= 180:
        time_ratio = 0.88
        reasons.append(f"Compatible pickup window ({effective_window_mins} min remaining)")
    else:
        time_ratio = 0.72
        reasons.append(f"Ample pickup window ({effective_window_mins // 60}h {effective_window_mins % 60}m remaining)")

    # Demand compatibility (0..1)
    daily_demand = float(collector.get("daily_food_requirement") or 0)
    if daily_demand > 0 and comparable_need is not None:
        demand_ratio = min(1.0, comparable_need / daily_demand) if comparable_need <= daily_demand else 0.85
        reasons.append("Aligns with organisation's active daily food demand")
    else:
        demand_ratio = 0.75

    # Capacity compatibility (0..1)
    if max_capacity and comparable_need is not None:
        utilization = comparable_need / float(max_capacity)
        capacity_ratio = 1.0 if utilization <= 0.85 else 0.85
        reasons.append("Can accommodate the full donation")
    else:
        capacity_ratio = 0.80

    # Category & dietary compatibility (0..1)
    category_match = 1.0 if (not accepted_categories or listing_category in accepted_categories) else 0.0
    dietary_match = 1.0 if (not accepted_dietary or listing_dietary in accepted_dietary) else 0.0
    cat_diet_ratio = (category_match + dietary_match) / 2.0
    if cat_diet_ratio >= 1.0:
        reasons.append(
            f"Accepts {str(listing_dietary).replace('_', '-')} {str(listing_category).replace('_', ' ')}"
        )

    total_weight = (
        w.geographic_proximity
        + w.time_feasibility
        + w.demand_compatibility
        + w.capacity_compatibility
        + w.category_dietary
    ) or 1.0

    weighted_score = (
        (proximity_ratio * w.geographic_proximity)
        + (time_ratio * w.time_feasibility)
        + (demand_ratio * w.demand_compatibility)
        + (capacity_ratio * w.capacity_compatibility)
        + (cat_diet_ratio * w.category_dietary)
    ) / total_weight

    final_score = round(min(100.0, max(0.0, weighted_score * 100.0)), 1)

    return MatchCandidateResult(
        listing_id=listing.get("id"),
        collector_id=collector.get("collector_id") or collector.get("id"),
        eligible=True,
        score=final_score,
        approximate_distance_km=distance_km,
        remaining_minutes=remaining_minutes,
        urgency_level=urgency,
        demand_compatibility_score=round(demand_ratio * 100.0, 1),
        capacity_compatibility_score=round(capacity_ratio * 100.0, 1),
        reasons=reasons,
    )


def weights_from_settings(settings: Settings) -> MatchingWeights:
    return MatchingWeights(
        geographic_proximity=settings.weight_proximity,
        time_feasibility=settings.weight_time_feasibility,
        demand_compatibility=settings.weight_demand,
        capacity_compatibility=settings.weight_capacity,
        category_dietary=settings.weight_category_dietary,
    )

