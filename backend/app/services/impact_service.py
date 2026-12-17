from typing import Any, Dict, Iterable, Set
from pydantic import BaseModel, Field


class ImpactEstimate(BaseModel):
    food_rescued_kg: float = Field(ge=0.0, le=10000.0)
    estimated_potential_meals: float
    illustrative_co2e_avoided_kg: float
    kg_per_potential_meal: float
    co2e_factor_per_kg: float
    methodology_note: str


class AggregatedImpact(BaseModel):
    total_food_rescued_kg: float
    actual_meals_redistributed: int
    estimated_potential_meals: float
    illustrative_co2e_avoided_kg: float
    completed_donations_count: int
    unweighed_completed_count: int
    methodology_note: str


def calculate_impact_estimate(
    food_rescued_kg: float,
    kg_per_potential_meal: float = 0.4,
    co2e_factor_per_kg: float = 2.5,
) -> ImpactEstimate:
    """
    Calculate illustrative potential meals and illustrative CO2e avoided from kg of food rescued.
    Uses configurable illustrative conversion factors; does not claim verified lifecycle audit.
    """
    safe_kg = max(0.0, float(food_rescued_kg))
    potential_meals = round(safe_kg / kg_per_potential_meal, 1) if kg_per_potential_meal > 0 else 0.0
    co2e_avoided = round(safe_kg * co2e_factor_per_kg, 2)

    return ImpactEstimate(
        food_rescued_kg=round(safe_kg, 2),
        estimated_potential_meals=potential_meals,
        illustrative_co2e_avoided_kg=co2e_avoided,
        kg_per_potential_meal=kg_per_potential_meal,
        co2e_factor_per_kg=co2e_factor_per_kg,
        methodology_note=(
            f"Illustrative estimates only ({kg_per_potential_meal} kg/meal and "
            f"{co2e_factor_per_kg} kg CO2e/kg). Not verified environmental measurements."
        ),
    )


def aggregate_completed_collections(
    collections: Iterable[Dict[str, Any]],
    kg_per_potential_meal: float = 0.4,
    co2e_factor_per_kg: float = 2.5,
) -> AggregatedImpact:
    """
    Aggregate impact strictly from verified completed collection records.
    - Never counts pending, available, reserved, or cancelled records.
    - Deduplicates by collection id / listing_id to prevent double-counting.
    - Never silently converts unknown units (portions/boxes/packets) into kilograms.
    - Keeps actual_meals_redistributed separate from estimated_potential_meals.
    """
    seen_ids: Set[str] = set()
    total_kg = 0.0
    actual_meals = 0
    completed_count = 0
    unweighed_count = 0

    for record in collections:
        if record.get("status") != "completed":
            continue

        unique_key = str(record.get("id") or record.get("listing_id") or "")
        if unique_key and unique_key in seen_ids:
            continue
        if unique_key:
            seen_ids.add(unique_key)

        completed_count += 1
        redistributed_kg = record.get("actual_redistributed_weight_kg")
        if redistributed_kg is None:
            redistributed_kg = record.get("actual_collected_weight_kg")

        if redistributed_kg is not None:
            total_kg += max(0.0, float(redistributed_kg))
        else:
            unweighed_count += 1

        if record.get("actual_meals_served") is not None:
            actual_meals += max(0, int(record["actual_meals_served"]))

    estimate = calculate_impact_estimate(
        total_kg,
        kg_per_potential_meal=kg_per_potential_meal,
        co2e_factor_per_kg=co2e_factor_per_kg,
    )

    return AggregatedImpact(
        total_food_rescued_kg=estimate.food_rescued_kg,
        actual_meals_redistributed=actual_meals,
        estimated_potential_meals=estimate.estimated_potential_meals,
        illustrative_co2e_avoided_kg=estimate.illustrative_co2e_avoided_kg,
        completed_donations_count=completed_count,
        unweighed_completed_count=unweighed_count,
        methodology_note=estimate.methodology_note,
    )

