from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from app.config import Settings, get_settings
from app.dependencies import get_supabase_admin

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
def health_check(settings: Settings = Depends(get_settings)):
    supabase_configured = bool(settings.supabase_url and settings.service_key)
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "supabase_configured": supabase_configured,
        "supabase_connected": get_supabase_admin(settings) is not None,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

