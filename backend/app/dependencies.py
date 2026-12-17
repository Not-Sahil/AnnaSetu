from functools import lru_cache
from typing import Optional
from supabase import Client, create_client

from app.config import Settings, get_settings


@lru_cache
def _cached_supabase_client(url: str, key: str) -> Client:
    return create_client(url, key)


def get_supabase_admin(settings: Settings) -> Optional[Client]:
    """Return a server-side Supabase client if configured, else None."""
    if not settings.supabase_url or not settings.service_key:
        return None
    return _cached_supabase_client(settings.supabase_url, settings.service_key)

