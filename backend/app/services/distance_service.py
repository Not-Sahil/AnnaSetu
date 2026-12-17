import math

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculate approximate straight-line (great-circle) distance in kilometers
    between two WGS84 coordinates using the Haversine formula.
    Note: This is straight-line distance, not road distance.
    """
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 2)


def conservative_travel_minutes(straight_line_km: float) -> int:
    """
    Conservative urban transit time estimate (assuming 15 km/h effective speed
    plus 20 minutes loading/handover buffer) when no routing provider is used.
    Used strictly as a conservative feasibility guard, not claimed as exact driving time.
    """
    if straight_line_km <= 0:
        return 20
    travel_mins = math.ceil((straight_line_km / 15.0) * 60.0)
    return travel_mins + 20

