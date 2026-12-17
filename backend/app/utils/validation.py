from datetime import datetime, timezone


def parse_iso_datetime(value: str | datetime) -> datetime:
    """Parse ISO-8601 datetime strings cleanly as timezone-aware UTC datetimes."""
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    normalized = value.strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)

