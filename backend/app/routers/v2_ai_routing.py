from typing import List, Optional
from fastapi import APIRouter, Depends, File, Query, UploadFile
from pydantic import BaseModel, Field

from app.config import Settings, get_settings
from app.dependencies import get_supabase_admin
from app.services.advanced_impact_service import (
    AdvancedSustainabilityMetrics,
    compute_advanced_sustainability_metrics,
)
from app.services.forecasting_service import (
    get_forecast_history,
    get_model_info,
    get_recommendations,
    parse_and_validate_csv,
    run_forecast,
)
from app.services.route_optimisation_service import (
    RoutePlanResponse,
    RouteStopInput,
    VehicleConfig,
    solve_vrptw,
)
from app.services.routing_service import estimate_road_leg
from app.utils.feature_flags import require_feature
from app.utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/api/v2", tags=["AnnaSetu v2 AI, Routing & Analytics"])


class PredictSurplusRequest(BaseModel):
    organisation_type: str = "Restaurant"
    food_category: str = "cooked_meals"
    meals_prepared: float = Field(default=200.0, gt=0)
    expected_demand: float = Field(default=170.0, ge=0)
    recent_surplus_avg: float = Field(default=22.0, ge=0)
    horizon_days: int = Field(default=7, ge=1, le=14)
    event_type: str = "none"
    is_holiday: bool = False
    season: str = "winter"


class EstimateRouteLegRequest(BaseModel):
    from_lat: float
    from_lon: float
    to_lat: float
    to_lon: float
    use_osrm: bool = True


class OptimiseRouteRequest(BaseModel):
    stops: List[RouteStopInput]
    vehicle: VehicleConfig


@router.get("/forecasting/history")
def forecasting_history(
    organisation_type: str = Query(default="Restaurant"),
    limit: int = Query(default=30, ge=5, le=180),
    _flag: bool = Depends(require_feature("surplusForecasting")),
):
    return get_forecast_history(organisation_type=organisation_type, limit=limit)


@router.post("/forecasting/predict")
def forecasting_predict(
    payload: PredictSurplusRequest,
    _flag: bool = Depends(require_feature("surplusForecasting")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    return run_forecast(payload.model_dump())


@router.get("/forecasting/model-info")
def forecasting_model_info(
    _flag: bool = Depends(require_feature("surplusForecasting")),
):
    return get_model_info()


@router.get("/forecasting/recommendations")
def forecasting_recommendations(
    organisation_type: str = Query(default="Bakery"),
    _flag: bool = Depends(require_feature("surplusForecasting")),
):
    return get_recommendations(organisation_type=organisation_type)


@router.post("/forecasting/upload-csv")
async def forecasting_upload_csv(
    file: UploadFile = File(...),
    _flag: bool = Depends(require_feature("surplusForecasting")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    content = await file.read()
    return parse_and_validate_csv(content)


@router.post("/routing/estimate")
def routing_estimate_leg(
    payload: EstimateRouteLegRequest,
    _flag: bool = Depends(require_feature("routeOptimisation")),
):
    return estimate_road_leg(
        payload.from_lat,
        payload.from_lon,
        payload.to_lat,
        payload.to_lon,
        use_osrm=payload.use_osrm,
    )


@router.post("/routing/optimise", response_model=RoutePlanResponse)
def routing_optimise(
    payload: OptimiseRouteRequest,
    _flag: bool = Depends(require_feature("routeOptimisation")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    return solve_vrptw(payload.stops, payload.vehicle)


@router.get("/analytics/advanced", response_model=AdvancedSustainabilityMetrics)
def advanced_sustainability_analytics(
    _flag: bool = Depends(require_feature("advancedAnalytics")),
    settings: Settings = Depends(get_settings),
):
    supabase = get_supabase_admin(settings)
    if supabase is None:
        return compute_advanced_sustainability_metrics([], [], [], [])
    cols = supabase.table("collections").select("*").execute().data or []
    listings = supabase.table("food_listings").select("id, status, quantity").execute().data or []
    demands = supabase.table("demand_records").select("*").execute().data or []
    return compute_advanced_sustainability_metrics(cols, listings, demands, [])

