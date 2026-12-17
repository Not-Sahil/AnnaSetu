from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.config import Settings, get_settings
from app.dependencies import get_supabase_admin
from app.schemas.analytics import EstimateRequest, ImpactBreakdownResponse
from app.services.impact_service import (
    ImpactEstimate,
    aggregate_completed_collections,
    calculate_impact_estimate,
)

router = APIRouter(prefix="/api/analytics", tags=["Environmental Impact Analytics"])


@router.post("/estimate", response_model=ImpactEstimate)
def estimate_environmental_impact(
    payload: EstimateRequest,
    settings: Settings = Depends(get_settings),
):
    """Interactive environmental impact calculator endpoint (separate from platform totals)."""
    kg_per_meal = payload.kg_per_potential_meal or settings.kg_per_potential_meal
    co2_factor = (
        payload.co2e_factor_per_kg
        if payload.co2e_factor_per_kg is not None
        else settings.co2e_factor_per_kg
    )
    return calculate_impact_estimate(
        food_rescued_kg=payload.food_rescued_kg,
        kg_per_potential_meal=kg_per_meal,
        co2e_factor_per_kg=co2_factor,
    )


@router.get("/impact", response_model=ImpactBreakdownResponse)
def get_platform_impact(
    days: int = Query(default=0, ge=0, le=3650, description="0 = All time"),
    settings: Settings = Depends(get_settings),
):
    """
    Return aggregated environmental & social impact strictly from verified completed collections.
    Does not expose individual contact details or private user data.
    """
    supabase = get_supabase_admin(settings)
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase backend credentials are not configured.",
        )

    query = supabase.table("collections").select(
        "id, listing_id, donor_id, collector_id, status, "
        "actual_collected_weight_kg, actual_redistributed_weight_kg, "
        "actual_meals_served, redistribution_confirmed_at"
    )
    if days > 0:
        from datetime import datetime, timedelta, timezone

        since_iso = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        query = query.gte("redistribution_confirmed_at", since_iso)

    collections_res = query.execute()
    rows = collections_res.data or []

    aggregated = aggregate_completed_collections(
        rows,
        kg_per_potential_meal=settings.kg_per_potential_meal,
        co2e_factor_per_kg=settings.co2e_factor_per_kg,
    )

    listings_res = supabase.table("food_listings").select("id, status").execute()
    listing_rows = listings_res.data or []
    terminal_count = sum(
        1 for item in listing_rows if item.get("status") in {"completed", "expired", "cancelled"}
    )
    completion_rate = (
        round((aggregated.completed_donations_count / terminal_count) * 100.0, 1)
        if terminal_count > 0
        else 0.0
    )

    active_donors = len({r["donor_id"] for r in rows if r.get("status") == "completed" and r.get("donor_id")})
    active_collectors = len(
        {r["collector_id"] for r in rows if r.get("status") == "completed" and r.get("collector_id")}
    )

    return ImpactBreakdownResponse(
        total_food_rescued_kg=aggregated.total_food_rescued_kg,
        actual_meals_redistributed=aggregated.actual_meals_redistributed,
        estimated_potential_meals=aggregated.estimated_potential_meals,
        illustrative_co2e_avoided_kg=aggregated.illustrative_co2e_avoided_kg,
        completed_donations_count=aggregated.completed_donations_count,
        unweighed_completed_count=aggregated.unweighed_completed_count,
        active_donors=active_donors,
        active_collectors=active_collectors,
        completion_rate_percent=completion_rate,
        source="supabase_verified_collections",
        methodology_note=aggregated.methodology_note,
    )

