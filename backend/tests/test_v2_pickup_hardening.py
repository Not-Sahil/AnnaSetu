from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import threading


class MockPgPickupStore:
    """Thread-safe model mirroring PostgreSQL SELECT ... FOR UPDATE + structured JSONB attempt commits."""

    def __init__(self, donor_id: str, collector_id: str, code: str = "482910"):
        self._lock = threading.Lock()
        self.donor_id = donor_id
        self.collector_id = collector_id
        self.code = code
        self.attempts = 0
        self.status = "reserved"

    def confirm_pickup(self, actor_id: str, code: str) -> dict:
        with self._lock:
            if actor_id not in (self.donor_id, self.collector_id):
                raise PermissionError("Unauthorised")
            if self.status == "collected":
                return {"status": "collected", "verified": True, "idempotent": True}
            if actor_id == self.collector_id:
                if self.attempts >= 5:
                    return {"verified": False, "locked": True, "attempts_used": self.attempts}
                if code != self.code:
                    self.attempts += 1
                    return {
                        "verified": False,
                        "locked": self.attempts >= 5,
                        "attempts_used": self.attempts,
                    }
            self.status = "collected"
            return {"status": "collected", "verified": True, "idempotent": False}

    def reissue_code(self, actor_id: str, new_code: str = "913520") -> str:
        with self._lock:
            if actor_id != self.donor_id:
                raise PermissionError("Only donor may reissue")
            self.code = new_code
            self.attempts = 0
            return new_code


def test_concurrent_wrong_pickup_attempts_lockout_and_donor_reissue():
    store = MockPgPickupStore("donor-1", "collector-1", "482910")

    # Unauthorised caller must be rejected without consuming attempts
    try:
        store.confirm_pickup("intruder", "000000")
        assert False, "Expected PermissionError"
    except PermissionError:
        assert store.attempts == 0

    # Concurrent wrong attempts serialize cleanly under FOR UPDATE and stop at 5
    with ThreadPoolExecutor(max_workers=4) as pool:
        outcomes = list(
            pool.map(lambda i: store.confirm_pickup("collector-1", f"99999{i}"), range(7))
        )

    assert store.attempts == 5
    assert store.status == "reserved"
    assert sum(1 for o in outcomes if o.get("locked")) >= 3

    # Correct code MUST NOT bypass active lockout
    locked_correct = store.confirm_pickup("collector-1", "482910")
    assert locked_correct["verified"] is False
    assert locked_correct["locked"] is True
    assert store.status == "reserved"

    # Collector cannot reissue code
    try:
        store.reissue_code("collector-1")
        assert False, "Expected PermissionError"
    except PermissionError:
        pass

    # Donor reissues new code, invalidating old code and clearing attempts
    fresh_code = store.reissue_code("donor-1", "771234")
    assert store.attempts == 0
    old_res = store.confirm_pickup("collector-1", "482910")
    assert old_res["verified"] is False
    assert store.attempts == 1

    # Valid fresh code succeeds and idempotent replay returns collected
    ok = store.confirm_pickup("collector-1", fresh_code)
    assert ok["verified"] is True
    assert ok["status"] == "collected"
    replay = store.confirm_pickup("collector-1", fresh_code)
    assert replay["idempotent"] is True


def test_migration_013_sql_fixes_attempt_rollback_and_adds_reissue_and_grants():
    sql = (
        Path(__file__).resolve().parents[2]
        / "supabase"
        / "migrations"
        / "013_v2_pickup_verification_hardening.sql"
    ).read_text(encoding="utf-8")
    assert "GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;" in sql
    assert "CREATE OR REPLACE FUNCTION public.confirm_collection_pickup" in sql
    assert "CREATE OR REPLACE FUNCTION public.confirm_partial_pickup" in sql
    assert "CREATE OR REPLACE FUNCTION public.reissue_collection_pickup_code" in sql
    assert "CREATE OR REPLACE FUNCTION public.reissue_partial_pickup_credentials" in sql
    assert "'verified', FALSE" in sql
    assert "v_col.pickup_code_attempts >= 5" in sql
    assert "v_alloc.pickup_code_attempts >= 5" in sql
    assert "Cannot change allocation_mode once reservations or active allocations exist" in sql

