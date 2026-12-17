from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from app.services.routing_service import build_distance_duration_matrix
from app.utils.validation import parse_iso_datetime

try:
    from ortools.constraint_solver import pywrapcp, routing_enums_pb2

    VRPTW_AVAILABLE = True
except Exception:
    VRPTW_AVAILABLE = False

# Illustrative light commercial vehicle emissions factor (kg CO2e per km)
ILLUSTRATIVE_VEHICLE_CO2E_PER_KM = 0.21


class RouteStopInput(BaseModel):
    listing_id: str
    title: str
    latitude: float
    longitude: float
    demand_quantity: float = Field(gt=0)
    pickup_start: str
    pickup_end: str
    service_minutes: int = Field(default=10, ge=1, le=60)
    refrigeration_required: bool = False


class VehicleConfig(BaseModel):
    depot_latitude: float
    depot_longitude: float
    vehicle_capacity: float = Field(gt=0)
    refrigeration_available: bool = True
    departure_time: Optional[str] = None
    use_osrm: bool = False


class OptimisedStopOutput(BaseModel):
    stop_order: int
    listing_id: str
    title: str
    latitude: float
    longitude: float
    arrival_minute_offset: int
    demand_quantity: float


class RoutePlanResponse(BaseModel):
    solver_used: str
    routing_provider: str
    assigned_stops: List[OptimisedStopOutput]
    unassigned_stops: List[Dict[str, str]]
    total_distance_km: float
    estimated_duration_minutes: int
    baseline_distance_km: float
    distance_saved_km: float
    vehicle_capacity_utilisation_percent: float
    estimated_transport_emissions_kg_co2e: float
    polyline_coordinates: List[List[float]]
    disclaimer: str = "Distances and emissions are planning estimates; live traffic is not included."


def solve_vrptw(
    stops: List[RouteStopInput],
    vehicle: VehicleConfig,
    now: Optional[datetime] = None,
) -> RoutePlanResponse:
    current_time = parse_iso_datetime(vehicle.departure_time) if vehicle.departure_time else (now or datetime.now(timezone.utc))

    eligible_stops: List[RouteStopInput] = []
    unassigned: List[Dict[str, str]] = []

    for s in stops:
        if s.refrigeration_required and not vehicle.refrigeration_available:
            unassigned.append({"listing_id": s.listing_id, "reason": "Requires refrigerated vehicle."})
            continue
        if s.demand_quantity > vehicle.vehicle_capacity:
            unassigned.append({"listing_id": s.listing_id, "reason": "Exceeds total vehicle capacity."})
            continue
        end_dt = parse_iso_datetime(s.pickup_end)
        if end_dt <= current_time:
            unassigned.append({"listing_id": s.listing_id, "reason": "Pickup window already closed."})
            continue
        eligible_stops.append(s)

    if not eligible_stops:
        return RoutePlanResponse(
            solver_used="ortools_vrptw" if VRPTW_AVAILABLE else "greedy_fallback",
            routing_provider="none",
            assigned_stops=[],
            unassigned_stops=unassigned,
            total_distance_km=0.0,
            estimated_duration_minutes=0,
            baseline_distance_km=0.0,
            distance_saved_km=0.0,
            vehicle_capacity_utilisation_percent=0.0,
            estimated_transport_emissions_kg_co2e=0.0,
            polyline_coordinates=[[vehicle.depot_latitude, vehicle.depot_longitude]],
        )

    points = [(vehicle.depot_latitude, vehicle.depot_longitude)] + [
        (s.latitude, s.longitude) for s in eligible_stops
    ]
    dist_mat, dur_mat, provider = build_distance_duration_matrix(points, use_osrm=vehicle.use_osrm)

    # Baseline route: visit eligible stops in input order and return to depot
    baseline_m = 0
    for idx in range(len(eligible_stops)):
        baseline_m += dist_mat[idx][idx + 1]
    baseline_m += dist_mat[len(eligible_stops)][0]
    baseline_km = round(baseline_m / 1000.0, 2)

    assigned_stops: List[OptimisedStopOutput] = []
    polyline: List[List[float]] = [[vehicle.depot_latitude, vehicle.depot_longitude]]
    total_dist_m = 0
    total_dur_min = 0
    total_load = 0.0
    solver_used = "ortools_vrptw"

    if VRPTW_AVAILABLE:
        manager = pywrapcp.RoutingIndexManager(len(points), 1, 0)
        routing = pywrapcp.RoutingModel(manager)

        def distance_callback(from_index, to_index):
            return dist_mat[manager.IndexToNode(from_index)][manager.IndexToNode(to_index)]

        transit_cb = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_cb)

        def time_callback(from_index, to_index):
            f_node = manager.IndexToNode(from_index)
            t_node = manager.IndexToNode(to_index)
            service = eligible_stops[f_node - 1].service_minutes if f_node > 0 else 0
            return dur_mat[f_node][t_node] + service

        time_cb = routing.RegisterTransitCallback(time_callback)
        routing.AddDimension(time_cb, 120, 720, False, "Time")
        time_dim = routing.GetDimensionOrDie("Time")

        for idx, s in enumerate(eligible_stops, start=1):
            start_off = max(0, int((parse_iso_datetime(s.pickup_start) - current_time).total_seconds() // 60))
            end_off = max(start_off + 1, int((parse_iso_datetime(s.pickup_end) - current_time).total_seconds() // 60))
            routing_idx = manager.NodeToIndex(idx)
            time_dim.CumulVar(routing_idx).SetRange(start_off, min(720, end_off))
            # Allow dropping infeasible stops with high penalty instead of failing
            routing.AddDisjunction([routing_idx], 100000)

        def demand_callback(from_index):
            node = manager.IndexToNode(from_index)
            return int(round(eligible_stops[node - 1].demand_quantity)) if node > 0 else 0

        demand_cb = routing.RegisterUnaryTransitCallback(demand_callback)
        routing.AddDimensionWithVehicleCapacity(
            demand_cb, 0, [int(round(vehicle.vehicle_capacity))], True, "Capacity"
        )

        search_params = pywrapcp.DefaultRoutingSearchParameters()
        search_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        search_params.time_limit.seconds = 2

        solution = routing.SolveWithParameters(search_params)
        if solution:
            index = routing.Start(0)
            order = 1
            visited_nodes = set()
            while not routing.IsEnd(index):
                next_index = solution.Value(routing.NextVar(index))
                node = manager.IndexToNode(index)
                next_node = manager.IndexToNode(next_index)
                total_dist_m += dist_mat[node][next_node]
                if next_node > 0:
                    s = eligible_stops[next_node - 1]
                    visited_nodes.add(next_node)
                    arr_min = solution.Min(time_dim.CumulVar(next_index))
                    assigned_stops.append(
                        OptimisedStopOutput(
                            stop_order=order,
                            listing_id=s.listing_id,
                            title=s.title,
                            latitude=s.latitude,
                            longitude=s.longitude,
                            arrival_minute_offset=arr_min,
                            demand_quantity=s.demand_quantity,
                        )
                    )
                    polyline.append([s.latitude, s.longitude])
                    total_load += s.demand_quantity
                    total_dur_min = max(total_dur_min, arr_min + s.service_minutes)
                    order += 1
                index = next_index
            polyline.append([vehicle.depot_latitude, vehicle.depot_longitude])

            for idx, s in enumerate(eligible_stops, start=1):
                if idx not in visited_nodes:
                    unassigned.append(
                        {"listing_id": s.listing_id, "reason": "Dropped by VRPTW due to time-window or capacity conflict."}
                    )
        else:
            solver_used = "greedy_fallback"

    if solver_used == "greedy_fallback" or (not VRPTW_AVAILABLE):
        solver_used = "greedy_fallback"
        rem_cap = vehicle.vehicle_capacity
        cur_node = 0
        cur_min = 0
        order = 1
        for idx, s in enumerate(eligible_stops, start=1):
            if s.demand_quantity <= rem_cap:
                total_dist_m += dist_mat[cur_node][idx]
                cur_min += dur_mat[cur_node][idx]
                assigned_stops.append(
                    OptimisedStopOutput(
                        stop_order=order,
                        listing_id=s.listing_id,
                        title=s.title,
                        latitude=s.latitude,
                        longitude=s.longitude,
                        arrival_minute_offset=cur_min,
                        demand_quantity=s.demand_quantity,
                    )
                )
                polyline.append([s.latitude, s.longitude])
                cur_min += s.service_minutes
                rem_cap -= s.demand_quantity
                total_load += s.demand_quantity
                cur_node = idx
                order += 1
            else:
                unassigned.append({"listing_id": s.listing_id, "reason": "Exceeds remaining vehicle capacity."})
        total_dist_m += dist_mat[cur_node][0]
        total_dur_min = cur_min + dur_mat[cur_node][0]
        polyline.append([vehicle.depot_latitude, vehicle.depot_longitude])

    total_km = round(total_dist_m / 1000.0, 2)
    saved_km = round(max(0.0, baseline_km - total_km), 2)
    util = round((total_load / vehicle.vehicle_capacity) * 100.0, 1) if vehicle.vehicle_capacity > 0 else 0.0
    emissions = round(total_km * ILLUSTRATIVE_VEHICLE_CO2E_PER_KM, 2)

    return RoutePlanResponse(
        solver_used=solver_used,
        routing_provider=provider,
        assigned_stops=assigned_stops,
        unassigned_stops=unassigned,
        total_distance_km=total_km,
        estimated_duration_minutes=total_dur_min,
        baseline_distance_km=baseline_km,
        distance_saved_km=saved_km,
        vehicle_capacity_utilisation_percent=util,
        estimated_transport_emissions_kg_co2e=emissions,
        polyline_coordinates=polyline,
    )

