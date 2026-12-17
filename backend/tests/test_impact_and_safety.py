from datetime import datetime, timedelta, timezone
from app.services.impact_service import aggregate_completed_collections, calculate_impact_estimate
from app.services.safety_service import REQUIRED_SAFETY_KEYS, evaluate_safety_screening


def test_interactive_impact_calculator_baseline():
    est = calculate_impact_estimate(40.0)
    assert est.food_rescued_kg == 40.0
    assert est.estimated_potential_meals == 100.0
    assert est.illustrative_co2e_avoided_kg == 100.0
    assert "Illustrative" in est.methodology_note


def test_impact_aggregation_rules():
    collections = [
        # Completed with weight and actual meals
        {
            "id": "c1",
            "listing_id": "l1",
            "status": "completed",
            "actual_collected_weight_kg": 20.0,
            "actual_redistributed_weight_kg": 18.0,
            "actual_meals_served": 42,
        },
        # Duplicate of c1 must NOT double-count
        {
            "id": "c1",
            "listing_id": "l1",
            "status": "completed",
            "actual_redistributed_weight_kg": 18.0,
            "actual_meals_served": 42,
        },
        # Completed without weight must NOT fabricate kg
        {
            "id": "c2",
            "listing_id": "l2",
            "status": "completed",
            "actual_collected_weight_kg": None,
            "actual_redistributed_weight_kg": None,
            "actual_meals_served": 30,
        },
        # Reserved / pending / cancelled must NOT count
        {
            "id": "c3",
            "listing_id": "l3",
            "status": "reserved",
            "actual_redistributed_weight_kg": 50.0,
            "actual_meals_served": 100,
        },
        {
            "id": "c4",
            "listing_id": "l4",
            "status": "cancelled",
            "actual_redistributed_weight_kg": 30.0,
            "actual_meals_served": 60,
        },
    ]

    agg = aggregate_completed_collections(collections)
    assert agg.completed_donations_count == 2
    assert agg.unweighed_completed_count == 1
    assert agg.total_food_rescued_kg == 18.0
    assert agg.actual_meals_redistributed == 72
    assert agg.estimated_potential_meals == 45.0


def test_safety_screening_outcomes():
    now = datetime(2026, 12, 17, 10, 0, tzinfo=timezone.utc)
    listing = {
        "safe_consume_by": (now + timedelta(hours=3)).isoformat(),
        "pickup_end": (now + timedelta(hours=2)).isoformat(),
        "refrigeration_required": True,
        "storage_conditions": "Chilled at 4C",
        "status": "available",
    }
    full_checklist = {k: True for k in REQUIRED_SAFETY_KEYS}

    ok = evaluate_safety_screening(listing, full_checklist, collector_refrigeration=True, now=now)
    assert ok["outcome"] == "declaration_complete"
    assert ok["eligible"] is True

    incompat = evaluate_safety_screening(listing, full_checklist, collector_refrigeration=False, now=now)
    assert incompat["outcome"] == "handling_requirements_incompatible"
    assert incompat["eligible"] is False

    partial = {**full_checklist, "allergens_disclosed": False}
    missing = evaluate_safety_screening(listing, partial, collector_refrigeration=True, now=now)
    assert missing["outcome"] == "additional_information_required"
    assert missing["eligible"] is False

