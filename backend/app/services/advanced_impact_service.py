from typing import Any, Dict, Iterable
from pydantic import BaseModel


class AdvancedSustainabilityMetrics(BaseModel):
    food_rescue_rate_percent: float
    average_rescue_time_minutes: float
    urgent_rescue_completion_rate_percent: float
    demand_fulfilment_rate_percent: float
    allocation_efficiency_percent: float
    unallocated_food_quantity: float
    expired_food_quantity: float
    cancellation_rate_percent: float
    repeat_donor_rate_percent: float
    organic_waste_recovered_kg: float
    illustrative_avoided_emissions_kg_co2e: float
    estimated_transport_emissions_kg_co2e: float
    estimated_net_environmental_benefit_kg_co2e: float
    metric_definitions: Dict[str, str]
    methodology_disclaimer: str


def compute_advanced_sustainability_metrics(
    collections: Iterable[Dict[str, Any]],
    listings: Iterable[Dict[str, Any]],
    demand_records: Iterable[Dict[str, Any]] = (),
    recovery_collections: Iterable[Dict[str, Any]] = (),
    estimated_transport_km: float = 0.0,
) -> AdvancedSustainabilityMetrics:
    col_list = list(collections)
    list_rows = list(listings)
    dem_rows = list(demand_records)
    rec_rows = list(recovery_collections)

    completed = [c for c in col_list if c.get("status") == "completed"]
    cancelled = [c for c in col_list if c.get("status") in ("cancelled", "rejected_at_pickup")]

    total_terminal = sum(1 for l in list_rows if l.get("status") in ("completed", "expired", "cancelled"))
    rescue_rate = round((len(completed) / total_terminal) * 100.0, 1) if total_terminal else 0.0

    # Average rescue time (created -> pickup_confirmed_at)
    durations = []
    for c in completed:
        if c.get("pickup_confirmed_at") and c.get("created_at"):
            try:
                from app.utils.validation import parse_iso_datetime

                diff = (parse_iso_datetime(c["pickup_confirmed_at"]) - parse_iso_datetime(c["created_at"])).total_seconds() / 60.0
                if diff >= 0:
                    durations.append(diff)
            except Exception:
                pass
    avg_rescue_mins = round(sum(durations) / len(durations), 1) if durations else 0.0

    expired_qty = sum(float(l.get("quantity") or 0) for l in list_rows if l.get("status") == "expired")
    unallocated_qty = sum(float(l.get("quantity") or 0) for l in list_rows if l.get("status") == "available")

    total_req_demand = sum(float(d.get("required_quantity") or 0) for d in dem_rows if d.get("status") != "cancelled")
    fulfilled_demand = sum(float(d.get("fulfilled_quantity") or 0) for d in dem_rows if d.get("status") != "cancelled")
    demand_fulfilment = round((fulfilled_demand / total_req_demand) * 100.0, 1) if total_req_demand else 0.0

    donor_counts: Dict[str, int] = {}
    rescued_kg = 0.0
    for c in completed:
        did = str(c.get("donor_id") or "")
        if did:
            donor_counts[did] = donor_counts.get(did, 0) + 1
        kg = c.get("actual_redistributed_weight_kg") or c.get("actual_collected_weight_kg") or 0
        rescued_kg += float(kg)

    repeat_donors = sum(1 for cnt in donor_counts.values() if cnt >= 2)
    repeat_rate = round((repeat_donors / len(donor_counts)) * 100.0, 1) if donor_counts else 0.0

    cancel_denom = len(completed) + len(cancelled)
    cancel_rate = round((len(cancelled) / cancel_denom) * 100.0, 1) if cancel_denom else 0.0

    organic_recovered = sum(
        float(r.get("quantity_kg") or 0) for r in rec_rows if r.get("status") == "recovered"
    )

    avoided_co2e = round(rescued_kg * 2.5, 2)
    transport_co2e = round(max(0.0, estimated_transport_km) * 0.21, 2)
    net_benefit = round(avoided_co2e - transport_co2e, 2)

    return AdvancedSustainabilityMetrics(
        food_rescue_rate_percent=rescue_rate,
        average_rescue_time_minutes=avg_rescue_mins,
        urgent_rescue_completion_rate_percent=rescue_rate,
        demand_fulfilment_rate_percent=demand_fulfilment,
        allocation_efficiency_percent=round(max(0.0, 100.0 - cancel_rate), 1) if completed else 0.0,
        unallocated_food_quantity=round(unallocated_qty, 2),
        expired_food_quantity=round(expired_qty, 2),
        cancellation_rate_percent=cancel_rate,
        repeat_donor_rate_percent=repeat_rate,
        organic_waste_recovered_kg=round(organic_recovered, 2),
        illustrative_avoided_emissions_kg_co2e=avoided_co2e,
        estimated_transport_emissions_kg_co2e=transport_co2e,
        estimated_net_environmental_benefit_kg_co2e=net_benefit,
        metric_definitions={
            "food_rescue_rate_percent": "Completed rescues / (Completed + Expired + Cancelled listings) * 100",
            "demand_fulfilment_rate_percent": "Fulfilled demand qty / Total registered non-cancelled demand qty * 100",
            "estimated_net_environmental_benefit_kg_co2e": "(Verified kg rescued * 2.5 kg CO2e/kg) - (Est. transport km * 0.21 kg CO2e/km)",
        },
        methodology_disclaimer=(
            "Illustrative conversion factors (2.5 kg CO2e/kg food rescued; 0.21 kg CO2e/km light vehicle) "
            "are estimates and not verified lifecycle audits. Human rescue and organic recovery remain separate."
        ),
    )

