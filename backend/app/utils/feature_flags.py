from typing import Dict
from fastapi import Depends, HTTPException, status
from pydantic import BaseModel

from app.config import Settings, get_settings


class BackendFeatureFlags(BaseModel):
    smartSplitAllocation: bool = False
    emergencyRescue: bool = False
    surplusForecasting: bool = False
    demandIntelligence: bool = False
    routeOptimisation: bool = False
    digitalFoodPassport: bool = False
    volunteerNetwork: bool = False
    wasteRecovery: bool = False
    recurringDonations: bool = False
    eventRescue: bool = False
    aiCopilot: bool = False
    advancedAnalytics: bool = False
    adminVerification: bool = False
    pushNotifications: bool = False
    multilingualSupport: bool = False
    pwaSupport: bool = False
    foodImageRecognition: bool = False
    coldChainMonitoring: bool = False
    csrPortal: bool = False


def resolve_backend_flags(settings: Settings) -> Dict[str, bool]:
    if getattr(settings, "disable_all_v2_flags", False):
        return {k: False for k in BackendFeatureFlags.model_fields}

    return {
        "smartSplitAllocation": settings.flag_smart_split_allocation,
        "emergencyRescue": settings.flag_emergency_rescue,
        "surplusForecasting": settings.flag_surplus_forecasting,
        "demandIntelligence": settings.flag_demand_intelligence,
        "routeOptimisation": settings.flag_route_optimisation,
        "digitalFoodPassport": settings.flag_digital_food_passport,
        "volunteerNetwork": settings.flag_volunteer_network,
        "wasteRecovery": settings.flag_waste_recovery,
        "recurringDonations": settings.flag_recurring_donations,
        "eventRescue": settings.flag_event_rescue,
        "aiCopilot": settings.flag_ai_copilot,
        "advancedAnalytics": settings.flag_advanced_analytics,
        "adminVerification": settings.flag_admin_verification,
        "pushNotifications": settings.flag_push_notifications,
        "multilingualSupport": settings.flag_multilingual_support,
        "pwaSupport": settings.flag_pwa_support,
        "foodImageRecognition": settings.flag_food_image_recognition,
        "coldChainMonitoring": settings.flag_cold_chain_monitoring,
        "csrPortal": settings.flag_csr_portal,
    }


def require_feature(flag_name: str):
    """FastAPI dependency enforcing server-side feature flag activation."""

    def _checker(settings: Settings = Depends(get_settings)):
        flags = resolve_backend_flags(settings)
        if not flags.get(flag_name, False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Feature '{flag_name}' is currently disabled.",
            )
        return True

    return _checker

