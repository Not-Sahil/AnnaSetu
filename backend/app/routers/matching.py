from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.dependencies import get_supabase_admin
from app.schemas.matching import (
    CalculateMatchRequest,
    CollectorMatchItem,
    MatchRecommendationItem,
)
from app.services.matching_service import (
    MatchCandidateResult,
    evaluate_match,
    weights_from_settings,
)
from app.utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/api/matching", tags=["Intelligent Matching"])


@router.post("/calculate", response_model=MatchCandidateResult)
def calculate_match_score(
    payload: CalculateMatchRequest,
    _user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Calculate deterministic compatibility score between a listing and a collector."""
    weights = payload.weights or weights_from_settings(settings)
    return evaluate_match(
        listing=payload.listing.model_dump(),
        collector=payload.collector.model_dump(),
        weights=weights,
        max_distance_km=settings.max_match_distance_km,
        now=datetime.now(timezone.utc),
    )


@router.get("/recommendations", response_model=List[MatchRecommendationItem])
def get_collector_recommendations(
    current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Return ranked eligible food listings for the authenticated collector."""
    supabase = get_supabase_admin(settings)
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase backend credentials are not configured.",
        )

    profile_res = (
        supabase.table("profiles")
        .select("id, role, latitude, longitude, organisation_name")
        .eq("id", current_user.user_id)
        .single()
        .execute()
    )
    profile = profile_res.data
    if not profile or profile.get("role") != "collector":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authenticated collectors can request collector recommendations.",
        )

    prefs_res = (
        supabase.table("collector_preferences")
        .select("*")
        .eq("collector_id", current_user.user_id)
        .maybe_single()
        .execute()
    )
    prefs = prefs_res.data or {}
    collector_record = {
        **prefs,
        "collector_id": current_user.user_id,
        "latitude": profile.get("latitude"),
        "longitude": profile.get("longitude"),
    }

    now_iso = datetime.now(timezone.utc).isoformat()
    listings_res = (
        supabase.table("food_listings")
        .select("*, profiles:donor_id(organisation_name)")
        .eq("status", "available")
        .gt("safe_consume_by", now_iso)
        .execute()
    )

    weights = weights_from_settings(settings)
    recommendations: List[MatchRecommendationItem] = []

    for row in listings_res.data or []:
        match_result = evaluate_match(
            listing=row,
            collector=collector_record,
            weights=weights,
            max_distance_km=settings.max_match_distance_km,
            now=datetime.now(timezone.utc),
        )
        if not match_result.eligible:
            continue

        donor_profile = row.get("profiles") or {}
        recommendations.append(
            MatchRecommendationItem(
                listing_id=row["id"],
                title=row["title"],
                donor_name=donor_profile.get("organisation_name"),
                category=row["category"],
                dietary_type=row["dietary_type"],
                quantity=float(row["quantity"]),
                unit=row["unit"],
                weight_kg=row.get("weight_kg"),
                safe_consume_by=row["safe_consume_by"],
                pickup_end=row["pickup_end"],
                match=match_result,
            )
        )

    recommendations.sort(key=lambda item: item.match.score, reverse=True)
    return recommendations


@router.get("/listings/{listing_id}/collectors", response_model=List[CollectorMatchItem])
def get_suitable_collectors_for_listing(
    listing_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Recommend compatible collectors for a donor's own listing."""
    supabase = get_supabase_admin(settings)
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase backend credentials are not configured.",
        )

    listing_res = (
        supabase.table("food_listings")
        .select("*")
        .eq("id", listing_id)
        .single()
        .execute()
    )
    listing = listing_res.data
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food listing not found.")

    if listing.get("donor_id") != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You may only view collector recommendations for your own listings.",
        )

    collectors_res = (
        supabase.table("profiles")
        .select("id, organisation_name, organisation_type, city, latitude, longitude, collector_preferences(*)")
        .eq("role", "collector")
        .execute()
    )

    weights = weights_from_settings(settings)
    results: List[CollectorMatchItem] = []

    for c_row in collectors_res.data or []:
        prefs_list = c_row.get("collector_preferences") or []
        prefs = prefs_list[0] if isinstance(prefs_list, list) and prefs_list else (
            prefs_list if isinstance(prefs_list, dict) else {}
        )
        collector_record = {
            **prefs,
            "collector_id": c_row["id"],
            "latitude": c_row.get("latitude"),
            "longitude": c_row.get("longitude"),
        }
        match_result = evaluate_match(
            listing=listing,
            collector=collector_record,
            weights=weights,
            max_distance_km=settings.max_match_distance_km,
            now=datetime.now(timezone.utc),
        )
        if not match_result.eligible:
            continue
        results.append(
            CollectorMatchItem(
                collector_id=c_row["id"],
                organisation_name=c_row.get("organisation_name") or "Collector Organisation",
                organisation_type=c_row.get("organisation_type"),
                city=c_row.get("city"),
                daily_food_requirement=prefs.get("daily_food_requirement"),
                maximum_collection_capacity=prefs.get("maximum_collection_capacity"),
                capacity_unit=prefs.get("capacity_unit"),
                refrigeration_available=bool(prefs.get("refrigeration_available", False)),
                match=match_result,
            )
        )

    results.sort(key=lambda item: item.match.score, reverse=True)
    return results

