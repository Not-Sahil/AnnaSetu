from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from app.services.distance_service import conservative_travel_minutes, haversine_km
from app.services.safety_service import evaluate_safety_screening
from app.utils.validation import parse_iso_datetime

try:
    from ortools.linear_solver import pywraplp

    ORTOOLS_AVAILABLE = True
except Exception:
    ORTOOLS_AVAILABLE = False


class SplitListingInput(BaseModel):
    id: str
    title: str
    category: str
    dietary_type: str
    total_quantity: float = Field(gt=0)
    remaining_quantity: float = Field(gt=0)
    minimum_claim_quantity: float = Field(default=1.0, gt=0)
    unit: str
    safe_consume_by: str
    pickup_end: str
    refrigeration_required: bool = False
    storage_conditions: str = "Standard food-grade storage"
    declaration_complete: bool = True
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class SplitCollectorCandidate(BaseModel):
    collector_id: str
    organisation_name: str
    available_capacity: float = Field(ge=0)
    capacity_unit: str = "portions"
    unmet_demand: float = Field(ge=0)
    accepted_food_categories: List[str] = Field(default_factory=list)
    accepted_dietary_types: List[str] = Field(default_factory=list)
    refrigeration_available: bool = False
    transport_available: bool = True
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class PlannedAllocationItem(BaseModel):
    collector_id: str
    organisation_name: str
    allocated_quantity: float
    unit: str
    approximate_distance_km: Optional[float] = None
    reasons: List[str] = Field(default_factory=list)


class AllocationPlanResult(BaseModel):
    listing_id: str
    total_available: float
    allocated_total: float
    unallocated_quantity: float
    utilisation_percent: float
    unit: str
    solver_used: str
    allocations: List[PlannedAllocationItem] = Field(default_factory=list)
    excluded_collectors: List[Dict[str, str]] = Field(default_factory=list)
    note: str = "Recommendation only — requires authorised donor approval before reserving."


def _filter_eligible_candidates(
    listing: SplitListingInput,
    candidates: List[SplitCollectorCandidate],
    now: datetime,
):
    eligible: List[Dict[str, Any]] = []
    excluded: List[Dict[str, str]] = []

    if not listing.declaration_complete:
        return [], [{"collector_id": "all", "reason": "Food safety declaration is incomplete."}]

    safe_dt = parse_iso_datetime(listing.safe_consume_by)
    pickup_dt = parse_iso_datetime(listing.pickup_end)
    if safe_dt <= now or pickup_dt <= now:
        return [], [{"collector_id": "all", "reason": "Listing has expired or pickup window closed."}]

    remaining_mins = int((min(safe_dt, pickup_dt) - now).total_seconds() // 60)

    for c in candidates:
        reasons_excl: List[str] = []
        if c.accepted_food_categories and listing.category not in c.accepted_food_categories:
            reasons_excl.append(f"Does not accept category '{listing.category}'.")
        if c.accepted_dietary_types and listing.dietary_type not in c.accepted_dietary_types:
            reasons_excl.append(f"Dietary preference excludes '{listing.dietary_type}'.")
        if listing.refrigeration_required and not c.refrigeration_available:
            reasons_excl.append("Missing required refrigeration.")
        if not c.transport_available:
            reasons_excl.append("No transport available for pickup.")
        if c.capacity_unit != listing.unit:
            reasons_excl.append(f"Capacity unit '{c.capacity_unit}' differs from listing unit '{listing.unit}'.")

        effective_cap = min(c.available_capacity, c.unmet_demand if c.unmet_demand > 0 else c.available_capacity)
        if effective_cap < listing.minimum_claim_quantity:
            reasons_excl.append(f"Available demand/capacity ({effective_cap}) is below minimum claim ({listing.minimum_claim_quantity}).")

        dist_km: Optional[float] = None
        if (
            listing.latitude is not None
            and listing.longitude is not None
            and c.latitude is not None
            and c.longitude is not None
        ):
            dist_km = haversine_km(listing.latitude, listing.longitude, c.latitude, c.longitude)
            if remaining_mins < conservative_travel_minutes(dist_km):
                reasons_excl.append("Insufficient remaining window for conservative transit estimate.")

        if reasons_excl:
            excluded.append({"collector_id": c.collector_id, "reason": " ".join(reasons_excl)})
        else:
            eligible.append(
                {
                    "candidate": c,
                    "max_alloc": min(listing.remaining_quantity, effective_cap),
                    "distance_km": dist_km,
                }
            )

    return eligible, excluded


def optimise_split_allocation(
    listing: SplitListingInput,
    candidates: List[SplitCollectorCandidate],
    prefer_ortools: bool = True,
    now: Optional[datetime] = None,
) -> AllocationPlanResult:
    """
    Optimise split donation allocation across compatible organisations.
    Uses Google OR-Tools MIP solver with deterministic greedy fallback.
    """
    current_time = now or datetime.now(timezone.utc)
    eligible, excluded = _filter_eligible_candidates(listing, candidates, current_time)

    if not eligible:
        return AllocationPlanResult(
            listing_id=listing.id,
            total_available=listing.remaining_quantity,
            allocated_total=0.0,
            unallocated_quantity=listing.remaining_quantity,
            utilisation_percent=0.0,
            unit=listing.unit,
            solver_used="ortools_mip" if (ORTOOLS_AVAILABLE and prefer_ortools) else "deterministic_greedy_fallback",
            allocations=[],
            excluded_collectors=excluded,
        )

    plan_items: List[PlannedAllocationItem] = []
    solver_label = "deterministic_greedy_fallback"

    if ORTOOLS_AVAILABLE and prefer_ortools:
        solver = pywraplp.Solver.CreateSolver("SCIP")
        if solver is not None:
            solver_label = "ortools_mip"
            qty_vars = []
            used_vars = []

            for idx, item in enumerate(eligible):
                cand: SplitCollectorCandidate = item["candidate"]
                max_alloc = float(item["max_alloc"])
                q_var = solver.NumVar(0.0, max_alloc, f"q_{idx}")
                u_var = solver.IntVar(0, 1, f"u_{idx}")
                # Enforce minimum claim when selected: min_claim * u <= q <= max_alloc * u
                solver.Add(q_var <= max_alloc * u_var)
                solver.Add(q_var >= min(listing.minimum_claim_quantity, max_alloc) * u_var)
                qty_vars.append(q_var)
                used_vars.append(u_var)

            # Total allocated must not exceed remaining available quantity
            solver.Add(sum(qty_vars) <= listing.remaining_quantity)

            # Objective: Maximise rescued quantity, reward unmet demand satisfaction,
            # mildly penalise distance and fragmentation (number of stops).
            objective_terms = []
            for idx, item in enumerate(eligible):
                cand = item["candidate"]
                dist = item["distance_km"] if item["distance_km"] is not None else 10.0
                demand_bonus = 0.05 if cand.unmet_demand > 0 else 0.0
                objective_terms.append((10.0 + demand_bonus - 0.02 * dist) * qty_vars[idx])
                objective_terms.append(-0.5 * used_vars[idx])

            solver.Maximize(solver.Sum(objective_terms))
            status = solver.Solve()

            if status in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
                for idx, item in enumerate(eligible):
                    val = round(qty_vars[idx].solution_value(), 2)
                    if val >= listing.minimum_claim_quantity or val > 0.01:
                        cand = item["candidate"]
                        dist = item["distance_km"]
                        reasons = [f"Matches unmet demand ({cand.unmet_demand} {listing.unit})"]
                        if dist is not None:
                            reasons.append(f"~{dist} km straight-line")
                        plan_items.append(
                            PlannedAllocationItem(
                                collector_id=cand.collector_id,
                                organisation_name=cand.organisation_name,
                                allocated_quantity=val,
                                unit=listing.unit,
                                approximate_distance_km=dist,
                                reasons=reasons,
                            )
                        )
            else:
                solver_label = "deterministic_greedy_fallback"

    if solver_label == "deterministic_greedy_fallback":
        # Greedy fallback sorted by unmet demand desc, then distance asc
        ordered = sorted(
            eligible,
            key=lambda x: (
                -(x["candidate"].unmet_demand),
                x["distance_km"] if x["distance_km"] is not None else 999.0,
            ),
        )
        rem = listing.remaining_quantity
        for item in ordered:
            if rem < listing.minimum_claim_quantity:
                break
            cand = item["candidate"]
            alloc = round(min(rem, float(item["max_alloc"])), 2)
            if alloc < listing.minimum_claim_quantity:
                continue
            rem = round(rem - alloc, 2)
            reasons = [f"Greedy fallback: aligns with unmet demand ({cand.unmet_demand} {listing.unit})"]
            if item["distance_km"] is not None:
                reasons.append(f"~{item['distance_km']} km straight-line")
            plan_items.append(
                PlannedAllocationItem(
                    collector_id=cand.collector_id,
                    organisation_name=cand.organisation_name,
                    allocated_quantity=alloc,
                    unit=listing.unit,
                    approximate_distance_km=item["distance_km"],
                    reasons=reasons,
                )
            )

    allocated_total = round(sum(p.allocated_quantity for p in plan_items), 2)
    unallocated = round(max(0.0, listing.remaining_quantity - allocated_total), 2)
    utilisation = round((allocated_total / listing.remaining_quantity) * 100.0, 1) if listing.remaining_quantity > 0 else 0.0

    return AllocationPlanResult(
        listing_id=listing.id,
        total_available=listing.remaining_quantity,
        allocated_total=allocated_total,
        unallocated_quantity=unallocated,
        utilisation_percent=utilisation,
        unit=listing.unit,
        solver_used=solver_label,
        allocations=plan_items,
        excluded_collectors=excluded,
    )

