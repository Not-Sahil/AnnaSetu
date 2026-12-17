from typing import Optional
from pydantic import BaseModel, Field


class EstimateRequest(BaseModel):
    food_rescued_kg: float = Field(ge=0.0, le=10000.0)
    kg_per_potential_meal: Optional[float] = Field(default=None, gt=0.0, le=5.0)
    co2e_factor_per_kg: Optional[float] = Field(default=None, ge=0.0, le=20.0)


class ImpactBreakdownResponse(BaseModel):
    total_food_rescued_kg: float
    actual_meals_redistributed: int
    estimated_potential_meals: float
    illustrative_co2e_avoided_kg: float
    completed_donations_count: int
    unweighed_completed_count: int
    active_donors: int
    active_collectors: int
    completion_rate_percent: float
    source: str
    methodology_note: str

