from typing import Dict, List, Tuple
import httpx
from app.services.distance_service import haversine_km

# Simple bounded in-memory route cache keyed by rounded coordinates
_ROUTE_CACHE: Dict[str, Dict] = {}


def _cache_key(lat1: float, lon1: float, lat2: float, lon2: float) -> str:
    return f"{round(lat1, 4)},{round(lon1, 4)}->{round(lat2, 4)},{round(lon2, 4)}"


def estimate_road_leg(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    use_osrm: bool = True,
) -> Dict:
    """
    Estimate road distance & duration via OSRM public router with caching and
    strict fallback to conservative Haversine straight-line estimates.
    """
    key = _cache_key(lat1, lon1, lat2, lon2)
    if key in _ROUTE_CACHE:
        return _ROUTE_CACHE[key]

    if use_osrm:
        url = (
            f"https://router.project-osrm.org/route/v1/driving/"
            f"{lon1},{lat1};{lon2},{lat2}?overview=full&geometries=geojson"
        )
        try:
            with httpx.Client(timeout=3.0) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    routes = data.get("routes") or []
                    if routes:
                        r0 = routes[0]
                        result = {
                            "distance_km": round(float(r0["distance"]) / 1000.0, 2),
                            "duration_minutes": round(float(r0["duration"]) / 60.0, 1),
                            "geometry": r0.get("geometry"),
                            "provider": "osrm_road_network",
                            "is_road_distance": True,
                            "traffic_included": False,
                        }
                        if len(_ROUTE_CACHE) < 500:
                            _ROUTE_CACHE[key] = result
                        return result
        except Exception:
            pass

    straight_km = haversine_km(lat1, lon1, lat2, lon2)
    # Conservative 18 km/h average urban estimate when OSRM is unreachable
    fallback_mins = round((straight_km / 18.0) * 60.0, 1) if straight_km > 0 else 2.0
    return {
        "distance_km": straight_km,
        "duration_minutes": fallback_mins,
        "geometry": {
            "type": "LineString",
            "coordinates": [[lon1, lat1], [lon2, lat2]],
        },
        "provider": "haversine_straight_line_fallback",
        "is_road_distance": False,
        "traffic_included": False,
    }


def build_distance_duration_matrix(
    points: List[Tuple[float, float]],
    use_osrm: bool = False,
) -> Tuple[List[List[int]], List[List[int]], str]:
    """
    Build integer distance (meters * 10 = 100m units or meters) and duration (minutes) matrices
    for OR-Tools VRPTW. Uses Haversine matrix by default for multi-stop speed or OSRM if enabled.
    """
    n = len(points)
    dist_mat = [[0] * n for _ in range(n)]
    dur_mat = [[0] * n for _ in range(n)]
    provider = "haversine_straight_line_fallback"

    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            leg = estimate_road_leg(
                points[i][0], points[i][1], points[j][0], points[j][1], use_osrm=use_osrm
            )
            if leg["is_road_distance"]:
                provider = leg["provider"]
            dist_mat[i][j] = int(round(leg["distance_km"] * 1000))
            dur_mat[i][j] = max(1, int(round(leg["duration_minutes"])))

    return dist_mat, dur_mat, provider

