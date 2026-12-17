from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app

TEST_SECRET = "test-super-secret-jwt-key-32-chars-minimum"
TEST_ISSUER = "https://example.supabase.co/auth/v1"


def override_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_jwt_issuer=TEST_ISSUER,
        supabase_jwt_secret=TEST_SECRET,
    )


def make_token(user_id: str = "user-123", expired: bool = False) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(minutes=30)
    return jwt.encode(
        {
            "sub": user_id,
            "aud": "authenticated",
            "iss": TEST_ISSUER,
            "exp": int(exp.timestamp()),
            "email": "demo@annasetu.org",
            "user_metadata": {"role": "collector"},
        },
        TEST_SECRET,
        algorithm="HS256",
    )


def test_health_and_public_estimate():
    client = TestClient(app)
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    est = client.post("/api/analytics/estimate", json={"food_rescued_kg": 40})
    assert est.status_code == 200
    data = est.json()
    assert data["estimated_potential_meals"] == 100.0
    assert data["illustrative_co2e_avoided_kg"] == 100.0


def test_protected_matching_requires_valid_supabase_jwt():
    app.dependency_overrides[get_settings] = override_settings
    client = TestClient(app)

    now = datetime.now(timezone.utc)
    payload = {
        "listing": {
            "id": "l1",
            "category": "cooked_meals",
            "dietary_type": "vegetarian",
            "quantity": 15,
            "unit": "kg",
            "weight_kg": 15,
            "safe_consume_by": (now + timedelta(hours=3)).isoformat(),
            "pickup_end": (now + timedelta(hours=2)).isoformat(),
            "refrigeration_required": False,
            "latitude": 19.0178,
            "longitude": 72.8302,
        },
        "collector": {
            "id": "c1",
            "daily_food_requirement": 40,
            "maximum_collection_capacity": 80,
            "capacity_unit": "kg",
            "accepted_food_categories": ["cooked_meals"],
            "accepted_dietary_types": ["vegetarian"],
            "latitude": 19.0195,
            "longitude": 72.8432,
        },
    }

    # Missing token -> 401
    unauth = client.post("/api/matching/calculate", json=payload)
    assert unauth.status_code == 401

    # Expired token -> 401
    expired_res = client.post(
        "/api/matching/calculate",
        json=payload,
        headers={"Authorization": f"Bearer {make_token(expired=True)}"},
    )
    assert expired_res.status_code == 401

    # Valid token -> 200
    ok_res = client.post(
        "/api/matching/calculate",
        json=payload,
        headers={"Authorization": f"Bearer {make_token()}"},
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["eligible"] is True
    assert ok_res.json()["score"] > 70.0

    app.dependency_overrides.clear()

