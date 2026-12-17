import asyncio
import logging
from app.config import Settings
from app.dependencies import get_supabase_admin

logger = logging.getLogger("annasetu.scheduler")


async def run_expiry_loop(settings: Settings, interval_seconds: int = 300) -> None:
    """
    Idempotent background expiry runner calling expire_stale_listings() every 5 minutes.
    Safe when Supabase is not configured or pg_cron is disabled.
    """
    while True:
        try:
            client = get_supabase_admin(settings)
            if client is not None:
                res = client.rpc("expire_stale_listings", {}).execute()
                expired_count = res.data or 0
                if expired_count:
                    logger.info("Scheduled expiry processed %s stale listing(s).", expired_count)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.debug("Expiry scheduler tick skipped: %s", exc)
        await asyncio.sleep(interval_seconds)

