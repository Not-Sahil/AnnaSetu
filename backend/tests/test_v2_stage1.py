from pathlib import Path
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app


def test_v2_flags_endpoint_defaults_to_disabled():
    app.dependency_overrides[get_settings] = lambda: Settings()
    client = TestClient(app)
    res = client.get("/api/v2/flags")
    assert res.status_code == 200
    body = res.json()
    assert body["disable_all_v2_flags"] is False
    assert all(val is False for val in body["flags"].values())
    assert "smartSplitAllocation" in body["flags"]
    assert "csrPortal" in body["flags"]
    app.dependency_overrides.clear()


def test_v2_flags_master_kill_switch():
    app.dependency_overrides[get_settings] = lambda: Settings(
        disable_all_v2_flags=True,
        flag_smart_split_allocation=True,
    )
    client = TestClient(app)
    res = client.get("/api/v2/flags")
    assert res.status_code == 200
    assert res.json()["flags"]["smartSplitAllocation"] is False
    app.dependency_overrides.clear()


def test_stage1_migration_contains_public_charts_and_attempt_limit():
    sql = (
        Path(__file__).resolve().parents[2]
        / "supabase"
        / "migrations"
        / "009_v2_stage1_public_charts_and_security.sql"
    ).read_text(encoding="utf-8")
    assert "get_public_impact_charts" in sql
    assert "pickup_code_attempts" in sql
    assert "expire_stale_listings" in sql

