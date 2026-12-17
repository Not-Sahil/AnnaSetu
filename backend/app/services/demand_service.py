from typing import Any, Dict, Iterable, List
from pydantic import BaseModel


class DemandSummary(BaseModel):
    total_required_quantity: float
    fulfilled_quantity: float
    unmet_quantity: float
    by_category: List[Dict[str, Any]]
    by_city: List[Dict[str, Any]]


def summarize_demand_records(
    records: Iterable[Dict[str, Any]],
    allocations: Iterable[Dict[str, Any]] = (),
) -> DemandSummary:
    """
    Aggregate registered organisation demand vs confirmed allocations without double-counting.
    """
    alloc_by_record: Dict[str, float] = {}
    seen_alloc_ids = set()
    for a in allocations:
        aid = str(a.get("id") or "")
        if aid and aid in seen_alloc_ids:
            continue
        if aid:
            seen_alloc_ids.add(aid)
        rec_id = str(a.get("demand_record_id") or "")
        alloc_by_record[rec_id] = alloc_by_record.get(rec_id, 0.0) + float(a.get("allocated_quantity") or 0)

    total_req = 0.0
    total_fulfilled = 0.0
    cat_map: Dict[str, Dict[str, float]] = {}
    city_map: Dict[str, Dict[str, float]] = {}

    for rec in records:
        if rec.get("status") == "cancelled":
            continue
        rid = str(rec.get("id") or "")
        req_qty = max(0.0, float(rec.get("required_quantity") or 0))
        fulfilled = min(req_qty, alloc_by_record.get(rid, 0.0))
        unmet = max(0.0, req_qty - fulfilled)

        total_req += req_qty
        total_fulfilled += fulfilled

        cat = str(rec.get("food_category") or "other")
        c_entry = cat_map.setdefault(cat, {"required": 0.0, "fulfilled": 0.0, "unmet": 0.0})
        c_entry["required"] += req_qty
        c_entry["fulfilled"] += fulfilled
        c_entry["unmet"] += unmet

        city = str(rec.get("city") or "Mumbai")
        ct_entry = city_map.setdefault(city, {"required": 0.0, "fulfilled": 0.0, "unmet": 0.0})
        ct_entry["required"] += req_qty
        ct_entry["fulfilled"] += fulfilled
        ct_entry["unmet"] += unmet

    return DemandSummary(
        total_required_quantity=round(total_req, 2),
        fulfilled_quantity=round(total_fulfilled, 2),
        unmet_quantity=round(max(0.0, total_req - total_fulfilled), 2),
        by_category=[{"category": k, **v} for k, v in cat_map.items()],
        by_city=[{"city": k, **v} for k, v in city_map.items()],
    )

