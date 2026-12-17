from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.config import Settings, get_settings
from app.dependencies import get_supabase_admin
from app.services.allocation_service import (
    AllocationPlanResult,
    SplitCollectorCandidate,
    SplitListingInput,
    optimise_split_allocation,
)
from app.services.demand_service import DemandSummary, summarize_demand_records
from app.services.rescue_service import RescueFeasibilityResult, evaluate_sos_rescue
from app.utils.feature_flags import require_feature
from app.utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/api/v2", tags=["AnnaSetu v2 Core Innovations"])


class OptimiseAllocationRequest(BaseModel):
    listing: SplitListingInput
    candidates: List[SplitCollectorCandidate]
    prefer_ortools: bool = True


class EvaluateRescueRequest(BaseModel):
    listing: dict
    collectors: List[dict]


@router.post("/allocation/optimise", response_model=AllocationPlanResult)
def optimise_allocation_plan(
    payload: OptimiseAllocationRequest,
    _flag: bool = Depends(require_feature("smartSplitAllocation")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    return optimise_split_allocation(
        listing=payload.listing,
        candidates=payload.candidates,
        prefer_ortools=payload.prefer_ortools,
        now=datetime.now(timezone.utc),
    )


@router.post("/rescue/evaluate", response_model=RescueFeasibilityResult)
def evaluate_rescue_endpoint(
    payload: EvaluateRescueRequest,
    _flag: bool = Depends(require_feature("emergencyRescue")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    return evaluate_sos_rescue(
        listing=payload.listing,
        collectors=payload.collectors,
        now=datetime.now(timezone.utc),
    )


@router.get("/demand/summary", response_model=DemandSummary)
def get_demand_summary(
    _flag: bool = Depends(require_feature("demandIntelligence")),
    settings: Settings = Depends(get_settings),
):
    supabase = get_supabase_admin(settings)
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase backend credentials are not configured.",
        )
    recs = supabase.table("demand_records").select("*").execute().data or []
    allocs = supabase.table("demand_allocations").select("*").execute().data or []
    return summarize_demand_records(recs, allocs)


@router.get("/passport/{reference}")
def get_food_passport(
    reference: str,
    _flag: bool = Depends(require_feature("digitalFoodPassport")),
    settings: Settings = Depends(get_settings),
):
    supabase = get_supabase_admin(settings)
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase backend credentials are not configured.",
        )
    res = supabase.rpc("get_public_food_passport", {"p_reference": reference}).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food passport not found.")
    return res.data

