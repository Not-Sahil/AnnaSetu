from fastapi import APIRouter, Depends
from app.config import Settings, get_settings
from app.utils.feature_flags import resolve_backend_flags

router = APIRouter(prefix="/api/v2", tags=["Feature Flags v2"])


@router.get("/flags")
def get_v2_feature_flags(settings: Settings = Depends(get_settings)):
    """Return active v2 feature flags configured on the backend."""
    return {
        "disable_all_v2_flags": settings.disable_all_v2_flags,
        "flags": resolve_backend_flags(settings),
    }

