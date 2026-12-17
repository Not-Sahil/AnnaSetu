from datetime import datetime, timedelta, timezone
from app.services.distance_service import haversine_km
from app.services.matching_service import MatchingWeights, evaluate_match


def _base_listing(now: datetime) -> dict:
    return {
        "id": "listing-1",
        "title": "Dal Rice Trays",
        "category": "cooked_meals",
        "dietary_type": "vegetarian",
        "quantity": 20,
        "unit": "kg",
        "weight_kg": 20.0,
        "safe_consume_by": (now + timedelta(hours=3)).isoformat(),
        "pickup_end": (now + timedelta(hours=2, minutes=30)).isoformat(),
        "refrigeration_required": False,
        "latitude": 19.0178,
        "longitude": 72.8302,
        "status": "available",
    }


def _base_collector() -> dict:
    return {
        "collector_id": "coll-1",
        "daily_food_requirement": 50.0,
        "maximum_collection_capacity": 100.0,
        "capacity_unit": "kg",
        "accepted_food_categories": ["cooked_meals", "bakery"],
        "accepted_dietary_types": ["vegetarian", "vegan"],
        "refrigeration_available": True,
        "latitude": 19.0195,
        "longitude": 72.8432,
    }


def test_haversine_mumbai_coordinates():
    # Dadar West to Dadar East (~1.38 km straight-line)
    dist = haversine_km(19.0178, 72.8302, 19.0195, 72.8432)
    assert 1.0 <= dist <= 2.0


def test_eligible_match_returns_high_score_and_reasons():
    now = datetime(2026, 12, 17, 10, 0, tzinfo=timezone.utc)
    result = evaluate_match(_base_listing(now), _base_collector(), now=now)
    assert result.eligible is True
    assert 70.0 <= result.score <= 100.0
    assert result.approximate_distance_km is not None
    assert any("straight-line" in r for r in result.reasons)


def test_excludes_expired_and_unavailable_listings():
    now = datetime(2026, 12, 17, 10, 0, tzinfo=timezone.utc)
    expired = _base_listing(now)
    expired["safe_consume_by"] = (now - timedelta(minutes=5)).isoformat()
    res_exp = evaluate_match(expired, _base_collector(), now=now)
    assert res_exp.eligible is False
    assert res_exp.score == 0.0

    reserved = _base_listing(now)
    reserved["status"] = "reserved"
    res_status = evaluate_match(reserved, _base_collector(), now=now)
    assert res_status.eligible is False


def test_excludes_dietary_category_capacity_and_cold_chain_mismatches():
    now = datetime(2026, 12, 17, 10, 0, tzinfo=timezone.utc)
    collector = _base_collector()
    collector["refrigeration_available"] = False
    collector["maximum_collection_capacity"] = 10.0

    listing = _base_listing(now)
    listing["refrigeration_required"] = True
    listing["dietary_type"] = "non_vegetarian"
    listing["category"] = "dairy"

    res = evaluate_match(listing, collector, now=now)
    assert res.eligible is False
    assert len(res.exclusion_reasons) >= 4


def test_custom_weights_affect_score():
    now = datetime(2026, 12, 17, 10, 0, tzinfo=timezone.utc)
    custom = MatchingWeights(
        geographic_proximity=0.80,
        time_feasibility=0.05,
        demand_compatibility=0.05,
        capacity_compatibility=0.05,
        category_dietary=0.05,
    )
    res = evaluate_match(_base_listing(now), _base_collector(), weights=custom, now=now)
    assert res.eligible is True
    assert res.score > 85.0

