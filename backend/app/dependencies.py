from functools import lru_cache
import logging
from typing import Optional
from supabase import Client, create_client

from app.config import Settings

logger = logging.getLogger("annasetu.supabase")


@lru_cache
def _cached_supabase_client(url: str, key: str) -> Client:
    return create_client(url, key)


def get_supabase_admin(settings: Settings) -> Optional[Client]:
    """Return a server-side Supabase client if configured, else None."""
    url = settings.supabase_url.strip().strip('"').strip("'")
    key = settings.service_key.strip().strip('"').strip("'")
    if not url or not key:
        return None
    try:
        return _cached_supabase_client(url, key)
    except Exception as exc:
        logger.warning("Could not initialize Supabase client: %s", exc)
        return None
