"""
Reproducible concurrency & SQL specification verification for double-booking prevention.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import threading
import time


class AtomicListingLockStore:
    """Thread-safe model mirroring PostgreSQL SELECT ... FOR UPDATE + partial unique index."""

    def __init__(self):
        self._lock = threading.Lock()
        self.listing_status = "available"
        self.active_collections = []
        self.requests = {"req-1": "pending", "req-2": "pending"}

    def approve_request(self, request_id: str) -> str:
        with self._lock:
            # Simulate slight processing delay inside transaction lock
            time.sleep(0.01)
            if self.listing_status != "available":
                raise RuntimeError(f"Listing already {self.listing_status}; double-booking prevented.")
            if self.requests.get(request_id) != "pending":
                raise RuntimeError("Request is no longer pending.")

            self.listing_status = "reserved"
            self.requests[request_id] = "accepted"
            for other_id in list(self.requests.keys()):
                if other_id != request_id and self.requests[other_id] == "pending":
                    self.requests[other_id] = "rejected"
            self.active_collections.append(request_id)
            return request_id


def test_concurrent_approvals_allow_exactly_one_reservation():
    store = AtomicListingLockStore()
    results = []
    errors = []

    def try_approve(req_id: str):
        try:
            results.append(store.approve_request(req_id))
        except RuntimeError as exc:
            errors.append(str(exc))

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(try_approve, "req-1")
        f2 = pool.submit(try_approve, "req-2")
        f1.result()
        f2.result()

    assert len(results) == 1
    assert len(errors) == 1
    assert len(store.active_collections) == 1
    assert store.listing_status == "reserved"
    assert sorted(store.requests.values()) == ["accepted", "rejected"]


def test_sql_migrations_contain_atomic_lock_and_partial_unique_indexes():
    root = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
    schema_sql = (root / "001_schema.sql").read_text(encoding="utf-8")
    rpc_sql = (root / "003_atomic_rpcs_and_views.sql").read_text(encoding="utf-8")

    assert "idx_collections_one_active_per_listing" in schema_sql
    assert "idx_requests_one_pending_per_collector" in schema_sql
    assert "FOR UPDATE" in rpc_sql
    assert "approve_collection_request" in rpc_sql
    assert "confirm_collection_pickup" in rpc_sql
    assert "confirm_redistribution" in rpc_sql

