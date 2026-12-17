from typing import List, Optional
from pydantic import BaseModel, Field
from app.services.matching_service import MatchCandidateResult, MatchingWeights


class ListingInput(BaseModel):
    id: Optional[str] = None
    title: Optional[str] = None
    category: str
    dietary_type: str
    quantity: float = Field(gt=0)
    unit: str
    weight_kg: Optional[float] = Field(default=None, gt=0)
    safe_consume_by: str
    pickup_end: str
    refrigeration_required: bool = False
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: str = "available"


class CollectorInput(BaseModel):
    id: Optional[str] = None
    collector_id: Optional[str] = None
    organisation_name: Optional[str] = None
    daily_food_requirement: Optional[float] = None
    maximum_collection_capacity: Optional[float] = None
    capacity_unit: str = "kg"
    accepted_food_categories: List[str] = Field(default_factory=list)
    accepted_dietary_types: List[str] = Field(default_factory=list)
    refrigeration_available: bool = False
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class CalculateMatchRequest(BaseModel):
    listing: ListingInput
    collector: CollectorInput
    weights: Optional[MatchingWeights] = None


class MatchRecommendationItem(BaseModel):
    listing_id: str
    title: str
    donor_name: Optional[str] = None
    category: str
    dietary_type: str
    quantity: float
    unit: str
    weight_kg: Optional[float] = None
    safe_consume_by: str
    pickup_end: str
    match: MatchCandidateResult


class CollectorMatchItem(BaseModel):
    collector_id: str
    organisation_name: str
    organisation_type: Optional[str] = None
    city: Optional[str] = None
    daily_food_requirement: Optional[float] = None
    maximum_collection_capacity: Optional[float] = None
    capacity_unit: Optional[str] = None
    refrigeration_available: bool = False
    match: MatchCandidateResult

