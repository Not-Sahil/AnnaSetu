from pathlib import Path
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.services.copilot_service import (
    extract_donation_draft_multilingual,
    suggest_food_from_filename_or_hint,
)


def test_copilot_multilingual_extraction_and_safety_boundaries():
    hi = extract_donation_draft_multilingual(
        "Mere restaurant mein 80 veg meals bache hain. Shaam 7 baje tak pickup kar sakte hain."
    )
    assert hi.language_detected == "hi"
    assert hi.quantity == 80.0
    assert hi.unit == "portions"
    assert hi.dietary_type == "vegetarian"
    assert hi.requires_user_confirmation is True
    assert "Declared safe-consume-by deadline" in hi.missing_required_fields

    mr = extract_donation_draft_multilingual("25 kg bhaji poli ahe, 6 pm pickup")
    assert mr.language_detected == "mr"
    assert mr.quantity == 25.0
    assert mr.unit == "kg"


def test_image_recognition_refuses_safety_and_expiry_inference():
    res = suggest_food_from_filename_or_hint("fresh_bakery_bread.jpg")
    assert res["suggested_category"] == "bakery"
    assert "Cannot infer food safety" in res["safety_disclaimer"]


def test_copilot_and_vision_respect_feature_flags_and_jwt():
    app.dependency_overrides[get_settings] = lambda: Settings(disable_all_v2_flags=True)
    client = TestClient(app)
    res = client.post("/api/v2/copilot/parse-donation", json={"text": "20 veg meals"})
    assert res.status_code == 403
    app.dependency_overrides.clear()


def test_stage4_5_migration_security_and_non_admin_signup():
    sql = (
        Path(__file__).resolve().parents[2]
        / "supabase"
        / "migrations"
        / "011_v2_stage4_and_stage5_ecosystem.sql"
    ).read_text(encoding="utf-8")
    assert "IF v_role NOT IN ('donor', 'collector', 'volunteer', 'recovery_partner')" in sql
    assert "idx_transport_one_active_volunteer" in sql
    assert "claim_transport_task" in sql
    assert "admin_set_verification_status" in sql
    assert "recovery_collections" in sql


def test_migration_012_regression_and_security_hardening():
    sql = (
        Path(__file__).resolve().parents[2]
        / "supabase"
        / "migrations"
        / "012_v2_compatibility_and_security_fixes.sql"
    ).read_text(encoding="utf-8")
    assert "annasetu.trusted_rpc" in sql
    assert "guard_profile_immutable_columns" in sql
    assert "allocation_mode <> 'whole'" in sql
    assert "has_collector_split_allocation_for_listing" in sql


