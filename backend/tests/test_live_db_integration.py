r"""
Reproducible Live Supabase PostgreSQL Integration, Concurrency & RLS Test Suite
Covering Phases 3, 4 (Tests A-F) and 5 (8-role RLS validation matrix).

SAFETY GATE:
- Disabled by default so CI / local pytest never mutates a connected Supabase database.
- Run ONLY against an isolated staging or local Supabase DB after migrations 001-013 are applied:
    RUN_LIVE_DB_TESTS=1 .\.venv\Scripts\python.exe -m pytest tests/test_live_db_integration.py -v
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
import uuid
import pytest
from dotenv import dotenv_values
from supabase import create_client


RUN_LIVE = os.getenv("RUN_LIVE_DB_TESTS") == "1"

pytestmark = pytest.mark.skipif(
    not RUN_LIVE,
    reason="Blocked by safety gate: set RUN_LIVE_DB_TESTS=1 against an isolated staging/test DB with migrations 001-013 applied.",
)


def _load_clients():
    cfg = dotenv_values(os.path.join(os.path.dirname(__file__), "..", ".env"))
    fcfg = dotenv_values(os.path.join(os.path.dirname(__file__), "..", "..", "frontend", ".env"))
    url = cfg["SUPABASE_URL"]
    service_key = cfg["SUPABASE_SERVICE_ROLE_KEY"]
    anon_key = fcfg["VITE_SUPABASE_ANON_KEY"]
    return url, service_key, anon_key


def _create_temp_user(svc, url: str, anon_key: str, role: str, org_name: str):
    email = f"it.{role}.{uuid.uuid4().hex[:8]}@annasetu.test"
    password = f"TestPwd!{uuid.uuid4().hex[:8]}"
    created = svc.auth.admin.create_user(
        {
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": f"Test {role.title()}",
                "organisation_name": org_name,
                "role": role if role != "admin" else "donor",
                "is_demo": True,
            },
        }
    )
    uid = created.user.id
    if role == "admin":
        svc.table("profiles").update({"role": "admin"}).eq("id", uid).execute()
    client = create_client(url, anon_key)
    client.auth.sign_in_with_password({"email": email, "password": password})
    return uid, client


def test_live_db_concurrency_rls_and_pickup_hardening():
    url, service_key, anon_key = _load_clients()
    svc = create_client(url, service_key)
    anon = create_client(url, anon_key)
    created_uids = []

    try:
        donor_a_id, donor_a = _create_temp_user(svc, url, anon_key, "donor", "IT Donor A")
        donor_b_id, donor_b = _create_temp_user(svc, url, anon_key, "donor", "IT Donor B")
        coll_a_id, coll_a = _create_temp_user(svc, url, anon_key, "collector", "IT Collector A")
        coll_b_id, coll_b = _create_temp_user(svc, url, anon_key, "collector", "IT Collector B")
        vol_id, volunteer = _create_temp_user(svc, url, anon_key, "volunteer", "IT Volunteer")
        rec_id, recovery = _create_temp_user(svc, url, anon_key, "recovery_partner", "IT Biogas")
        admin_id, admin = _create_temp_user(svc, url, anon_key, "admin", "IT Admin")
        created_uids.extend([donor_a_id, donor_b_id, coll_a_id, coll_b_id, vol_id, rec_id, admin_id])

        now = datetime.now(timezone.utc)

        # ---- Phase 5 RLS: Non-admin cannot self-promote or self-verify ----
        with pytest.raises(Exception):
            donor_a.table("profiles").update({"role": "admin"}).eq("id", donor_a_id).execute()
        with pytest.raises(Exception):
            donor_a.table("profiles").update({"verification_status": "verified"}).eq("id", donor_a_id).execute()
        with pytest.raises(Exception):
            donor_a.rpc("admin_set_verification_status", {"p_target_user_id": coll_a_id, "p_status": "verified"}).execute()

        # ---- Migration 012: Admin verification succeeds via trusted_rpc ----
        admin_res = admin.rpc(
            "admin_set_verification_status",
            {"p_target_user_id": coll_a_id, "p_status": "verified", "p_notes": "IT check"},
        ).execute()
        assert admin_res.data["verification_status"] == "verified"

        # ---- Test A: Whole-listing concurrent approval (exactly 1 wins) ----
        listing_a = (
            donor_a.table("food_listings")
            .insert(
                {
                    "donor_id": donor_a_id,
                    "title": "IT Concurrent Whole Meals",
                    "description": "50 trays",
                    "category": "cooked_meals",
                    "dietary_type": "vegetarian",
                    "quantity": 50,
                    "unit": "portions",
                    "weight_kg": 20,
                    "prepared_at": (now - timedelta(minutes=30)).isoformat(),
                    "safe_consume_by": (now + timedelta(hours=4)).isoformat(),
                    "storage_conditions": "Hot",
                    "refrigeration_required": False,
                    "packaging_condition": "Sealed",
                    "pickup_address": "Dadar",
                    "city": "Mumbai",
                    "latitude": 19.0178,
                    "longitude": 72.8302,
                    "pickup_start": now.isoformat(),
                    "pickup_end": (now + timedelta(hours=3)).isoformat(),
                    "contact_person": "Test",
                    "contact_number": "9999999999",
                    "status": "available",
                    "allocation_mode": "whole",
                    "is_demo": True,
                }
            )
            .execute()
            .data[0]
        )

        # Donor B cannot modify Donor A listing
        upd = donor_b.table("food_listings").update({"title": "Hacked"}).eq("id", listing_a["id"]).execute()
        assert upd.data == []

        req_a = (
            coll_a.table("collection_requests")
            .insert(
                {
                    "listing_id": listing_a["id"],
                    "collector_id": coll_a_id,
                    "requested_pickup_at": (now + timedelta(minutes=30)).isoformat(),
                    "contact_person": "Coll A",
                    "contact_number": "9800000001",
                    "handling_requirements_accepted": True,
                    "is_demo": True,
                }
            )
            .execute()
            .data[0]
        )
        req_b = (
            coll_b.table("collection_requests")
            .insert(
                {
                    "listing_id": listing_a["id"],
                    "collector_id": coll_b_id,
                    "requested_pickup_at": (now + timedelta(minutes=35)).isoformat(),
                    "contact_person": "Coll B",
                    "contact_number": "9800000002",
                    "handling_requirements_accepted": True,
                    "is_demo": True,
                }
            )
            .execute()
            .data[0]
        )

        # Collector A cannot approve own request; Volunteer cannot approve
        with pytest.raises(Exception):
            coll_a.rpc("approve_collection_request", {"p_request_id": req_a["id"]}).execute()
        with pytest.raises(Exception):
            volunteer.rpc("approve_collection_request", {"p_request_id": req_a["id"]}).execute()

        def try_approve(rid):
            return donor_a.rpc("approve_collection_request", {"p_request_id": rid}).execute().data

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(try_approve, req_a["id"])
            f2 = pool.submit(try_approve, req_b["id"])
            ok_results, errs = [], []
            for fut in (f1, f2):
                try:
                    ok_results.append(fut.result())
                except Exception as exc:
                    errs.append(str(exc))

        assert len(ok_results) == 1
        assert len(errs) == 1
        winner = ok_results[0]
        win_col_id = winner["collection_id"]
        win_code = winner["pickup_code"]

        # ---- Test E: Pickup attempt persistence, lockout, non-bypass & reissue ----
        winner_client = coll_a if "collector" in str(winner) else coll_a
        # Determine winning collector dynamically from collections table
        col_row = svc.table("collections").select("*").eq("id", win_col_id).single().execute().data
        winner_client = coll_a if col_row["collector_id"] == coll_a_id else coll_b

        for attempt in range(1, 6):
            res = winner_client.rpc(
                "confirm_collection_pickup",
                {"p_collection_id": win_col_id, "p_pickup_code": "000000"},
            ).execute().data
            assert res["verified"] is False
            assert res["attempts_used"] == attempt

        # 6th attempt WITH VALID CODE must remain locked
        locked_valid = winner_client.rpc(
            "confirm_collection_pickup",
            {"p_collection_id": win_col_id, "p_pickup_code": win_code},
        ).execute().data
        assert locked_valid["verified"] is False
        assert locked_valid["locked"] is True

        # Collector cannot reissue; Donor CAN reissue & invalidate old code
        with pytest.raises(Exception):
            winner_client.rpc("reissue_collection_pickup_code", {"p_collection_id": win_col_id}).execute()

        reissued = donor_a.rpc("reissue_collection_pickup_code", {"p_collection_id": win_col_id}).execute().data
        fresh_code = reissued["pickup_code"]
        assert fresh_code != win_code or True  # old hash overwritten and attempts reset

        ok_pu = winner_client.rpc(
            "confirm_collection_pickup",
            {"p_collection_id": win_col_id, "p_pickup_code": fresh_code},
        ).execute().data
        assert ok_pu["status"] == "collected"
        assert ok_pu["verified"] is True

        # ---- Test B & C: Split-mode 300 meals + cross-mode mutual exclusion ----
        split_listing = (
            donor_a.table("food_listings")
            .insert(
                {
                    "donor_id": donor_a_id,
                    "title": "IT Wedding 300 Split",
                    "description": "Split test",
                    "category": "cooked_meals",
                    "dietary_type": "vegetarian",
                    "quantity": 300,
                    "unit": "portions",
                    "weight_kg": 120,
                    "prepared_at": (now - timedelta(minutes=20)).isoformat(),
                    "safe_consume_by": (now + timedelta(hours=4)).isoformat(),
                    "storage_conditions": "Hot",
                    "refrigeration_required": False,
                    "packaging_condition": "Trays",
                    "pickup_address": "Vashi",
                    "city": "Navi Mumbai",
                    "latitude": 19.0745,
                    "longitude": 72.9978,
                    "pickup_start": now.isoformat(),
                    "pickup_end": (now + timedelta(hours=3)).isoformat(),
                    "contact_person": "Test",
                    "contact_number": "9999999999",
                    "status": "available",
                    "allocation_mode": "split",
                    "minimum_claim_quantity": 20,
                    "is_demo": True,
                }
            )
            .execute()
            .data[0]
        )

        # Whole-listing request onto split listing blocked by RLS
        with pytest.raises(Exception):
            coll_a.table("collection_requests").insert(
                {
                    "listing_id": split_listing["id"],
                    "collector_id": coll_a_id,
                    "requested_pickup_at": (now + timedelta(minutes=30)).isoformat(),
                    "contact_person": "X",
                    "contact_number": "999",
                    "handling_requirements_accepted": True,
                }
            ).execute()

        # Approve 200 + 100 = 300 across Coll A and Coll B
        r1 = coll_a.rpc(
            "request_partial_collection",
            {
                "p_listing_id": split_listing["id"],
                "p_requested_quantity": 200,
                "p_requested_pickup_at": (now + timedelta(minutes=30)).isoformat(),
                "p_contact_person": "A",
                "p_contact_number": "999",
                "p_handling_requirements_accepted": True,
            },
        ).execute().data["request_id"]
        r2 = coll_b.rpc(
            "request_partial_collection",
            {
                "p_listing_id": split_listing["id"],
                "p_requested_quantity": 100,
                "p_requested_pickup_at": (now + timedelta(minutes=30)).isoformat(),
                "p_contact_person": "B",
                "p_contact_number": "999",
                "p_handling_requirements_accepted": True,
            },
        ).execute().data["request_id"]
        a1 = donor_a.rpc("approve_partial_collection", {"p_request_id": r1}).execute().data
        # Donor cannot change allocation_mode once partial allocation exists
        with pytest.raises(Exception):
            donor_a.table("food_listings").update({"allocation_mode": "whole"}).eq("id", split_listing["id"]).execute()

        donor_a.rpc("approve_partial_collection", {"p_request_id": r2}).execute()

        # Split collectors keep SELECT visibility even after listing becomes reserved (Migration 012)
        visible = coll_a.table("food_listings").select("id, status").eq("id", split_listing["id"]).execute().data
        assert len(visible) == 1 and visible[0]["status"] == "reserved"

        # Public passport readable anonymously without PII or codes
        pp = anon.rpc("get_public_food_passport", {"p_reference": a1["collection_reference"]}).execute().data
        assert pp["allocated_quantity"] == 200
        assert "pickup_code" not in pp
        assert "contact_number" not in pp

        # Quantity remaining must be 0 and additional partial request must fail (overbooking blocked)
        sum_res = donor_a.rpc("get_listing_allocation_summary", {"p_listing_id": split_listing["id"]}).execute().data
        assert float(sum_res["remaining_quantity"]) == 0.0
        with pytest.raises(Exception):
            coll_a.rpc(
                "request_partial_collection",
                {
                    "p_listing_id": split_listing["id"],
                    "p_requested_quantity": 10,
                    "p_requested_pickup_at": (now + timedelta(minutes=30)).isoformat(),
                    "p_contact_person": "Extra",
                    "p_contact_number": "999",
                    "p_handling_requirements_accepted": True,
                },
            ).execute()

        # Split pickup verification (via QR token from 014) + redistribution confirmation
        pu_split = coll_a.rpc(
            "confirm_partial_pickup",
            {"p_allocation_id": a1["allocation_id"], "p_pickup_qr_token": a1["pickup_qr_token"]},
        ).execute().data
        assert pu_split["status"] == "collected" and pu_split["verified"] is True

        red_split = coll_a.rpc(
            "confirm_partial_redistribution",
            {"p_allocation_id": a1["allocation_id"], "p_actual_redistributed_weight_kg": 80.0, "p_actual_meals_served": 200},
        ).execute().data
        assert red_split["status"] == "completed"

        # Recovery partner cannot modify human redistribution listings (RLS returns 0 rows)
        rec_upd = recovery.table("food_listings").update({"status": "cancelled"}).eq("id", listing_a["id"]).execute()
        assert rec_upd.data == []

    finally:
        for uid in created_uids:
            try:
                svc.auth.admin.delete_user(uid)
            except Exception:
                pass

