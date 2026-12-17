from datetime import datetime, timedelta, timezone
from pathlib import Path
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.services.allocation_service import (
    SplitCollectorCandidate,
    SplitListingInput,
    optimise_split_allocation,
)
from app.services.demand_service import summarize_demand_records
from app.services.rescue_service import evaluate_sos_rescue


def test_ortools_split_allocation_rescues_300_meals_without_overbooking():
    now = datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc)
    listing = SplitListingInput(
        id="wedding-1",
        title="300 Wedding Veg Thalis",
        category="cooked_meals",
        dietary_type="vegetarian",
        total_quantity=300,
        remaining_quantity=300,
        minimum_claim_quantity=20,
        unit="portions",
        safe_consume_by=(now + timedelta(hours=4)).isoformat(),
        pickup_end=(now + timedelta(hours=3)).isoformat(),
        latitude=19.0178,
        longitude=72.8302,
    )
    candidates = [
        SplitCollectorCandidate(
            collector_id="ngo-a",
            organisation_name="NGO A",
            available_capacity=120,
            capacity_unit="portions",
            unmet_demand=120,
            accepted_food_categories=["cooked_meals"],
            accepted_dietary_types=["vegetarian"],
            latitude=19.0195,
            longitude=72.8432,
        ),
        SplitCollectorCandidate(
            collector_id="ngo-b",
            organisation_name="NGO B",
            available_capacity=100,
            capacity_unit="portions",
            unmet_demand=100,
            accepted_food_categories=["cooked_meals"],
            accepted_dietary_types=["vegetarian"],
            latitude=19.0368,
            longitude=72.8423,
        ),
        SplitCollectorCandidate(
            collector_id="ngo-c",
            organisation_name="NGO C",
            available_capacity=80,
            capacity_unit="portions",
            unmet_demand=80,
            accepted_food_categories=["cooked_meals"],
            accepted_dietary_types=["vegetarian"],
            latitude=19.0607,
            longitude=72.8295,
        ),
    ]

    plan = optimise_split_allocation(listing, candidates, prefer_ortools=True, now=now)
    assert plan.allocated_total == 300.0
    assert plan.unallocated_quantity == 0.0
    assert plan.utilisation_percent == 100.0
    assert len(plan.allocations) == 3

    # Also test greedy fallback explicitly
    fallback = optimise_split_allocation(listing, candidates, prefer_ortools=False, now=now)
    assert fallback.solver_used == "deterministic_greedy_fallback"
    assert fallback.allocated_total == 300.0


def test_sos_rescue_rejects_expired_and_ranks_feasible():
    now = datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc)
    urgent_listing = {
        "id": "l-sos",
        "category": "cooked_meals",
        "dietary_type": "vegetarian",
        "quantity": 40,
        "unit": "portions",
        "safe_consume_by": (now + timedelta(minutes=75)).isoformat(),
        "pickup_end": (now + timedelta(minutes=70)).isoformat(),
        "status": "available",
        "latitude": 19.0178,
        "longitude": 72.8302,
    }
    collectors = [
        {
            "collector_id": "c1",
            "organisation_name": "Dadar Seva",
            "accepted_food_categories": ["cooked_meals"],
            "accepted_dietary_types": ["vegetarian"],
            "latitude": 19.0195,
            "longitude": 72.8432,
        }
    ]
    res = evaluate_sos_rescue(urgent_listing, collectors, now=now)
    assert res.feasible is True
    assert res.recommended_sos is True
    assert len(res.ranked_collectors) == 1

    too_late = {**urgent_listing, "safe_consume_by": (now + timedelta(minutes=10)).isoformat()}
    res_late = evaluate_sos_rescue(too_late, collectors, now=now)
    assert res_late.feasible is False


def test_demand_summary_prevents_double_counting_and_excludes_cancelled():
    records = [
        {"id": "d1", "food_category": "cooked_meals", "city": "Mumbai", "required_quantity": 100, "status": "open"},
        {"id": "d2", "food_category": "bakery", "city": "Navi Mumbai", "required_quantity": 50, "status": "cancelled"},
    ]
    allocs = [
        {"id": "a1", "demand_record_id": "d1", "allocated_quantity": 40},
        {"id": "a1", "demand_record_id": "d1", "allocated_quantity": 40},
    ]
    summary = summarize_demand_records(records, allocs)
    assert summary.total_required_quantity == 100.0
    assert summary.fulfilled_quantity == 40.0
    assert summary.unmet_quantity == 60.0


def test_v2_endpoints_blocked_when_feature_flags_disabled():
    app.dependency_overrides[get_settings] = lambda: Settings(disable_all_v2_flags=True)
    client = TestClient(app)
    res = client.get("/api/v2/demand/summary")
    assert res.status_code == 403
    res_p = client.get("/api/v2/passport/AS-DEMO-0001")
    assert res_p.status_code == 403
    app.dependency_overrides.clear()


def test_stage2_migration_contains_atomic_partial_booking_and_passport():
    sql = (
        Path(__file__).resolve().parents[2]
        / "supabase"
        / "migrations"
        / "010_v2_stage2_core_innovations.sql"
    ).read_text(encoding="utf-8")
    for name in [
        "request_partial_collection",
        "approve_partial_collection",
        "cancel_partial_reservation",
        "confirm_partial_pickup",
        "confirm_partial_redistribution",
        "get_listing_allocation_summary",
        "get_public_food_passport",
    ]:
        assert name in sql

