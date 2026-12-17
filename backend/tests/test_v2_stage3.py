from datetime import datetime, timedelta, timezone
from app.ml.data.generate_synthetic import generate_synthetic_surplus_dataset
from app.ml.prediction.forecaster import predict_upcoming_surplus
from app.ml.preprocessing.features import build_leakage_free_features, validate_operations_dataframe
from app.ml.training.train_forecaster import train_and_evaluate
from app.services.advanced_impact_service import compute_advanced_sustainability_metrics
from app.services.route_optimisation_service import RouteStopInput, VehicleConfig, solve_vrptw
from app.services.routing_service import estimate_road_leg


def test_ml_dataset_leakage_free_features_and_training():
    df = generate_synthetic_surplus_dataset(days=60, seed=42)
    ok, errors = validate_operations_dataframe(df)
    assert ok is True
    assert errors == []

    feat_df = build_leakage_free_features(df)
    # Check lag_1 does not equal same-row surplus everywhere (proves chronological shift)
    first_org = feat_df[feat_df["donor_id"] == feat_df["donor_id"].iloc[0]]
    assert first_org["surplus_lag_1"].iloc[2] == first_org["surplus_quantity"].iloc[1]

    meta = train_and_evaluate(days=90)
    assert meta["selected_model"] in ("XGBoostRegressor", "RandomForestRegressor")
    assert meta["metrics"]["selected_test_mae"] >= 0
    assert meta["data_source"] == "synthetic_demonstration_dataset"

    forecast = predict_upcoming_surplus(
        organisation_type="Restaurant",
        meals_prepared=220,
        expected_demand=180,
        horizon_days=5,
    )
    assert len(forecast["predictions"]) == 5
    assert forecast["is_confirmed_listing"] is False


def test_vrptw_route_optimisation_and_infeasible_handling():
    now = datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc)
    stops = [
        RouteStopInput(
            listing_id="s1",
            title="Dadar Lunch",
            latitude=19.0178,
            longitude=72.8302,
            demand_quantity=30,
            pickup_start=now.isoformat(),
            pickup_end=(now + timedelta(hours=3)).isoformat(),
            refrigeration_required=False,
        ),
        RouteStopInput(
            listing_id="s2",
            title="Bandra Bakery",
            latitude=19.0607,
            longitude=72.8295,
            demand_quantity=25,
            pickup_start=now.isoformat(),
            pickup_end=(now + timedelta(hours=3)).isoformat(),
            refrigeration_required=False,
        ),
        RouteStopInput(
            listing_id="s3-too-heavy",
            title="Oversized Banquet",
            latitude=19.0745,
            longitude=72.9978,
            demand_quantity=500,
            pickup_start=now.isoformat(),
            pickup_end=(now + timedelta(hours=3)).isoformat(),
            refrigeration_required=False,
        ),
    ]
    vehicle = VehicleConfig(
        depot_latitude=19.0195,
        depot_longitude=72.8432,
        vehicle_capacity=100,
        refrigeration_available=True,
        departure_time=now.isoformat(),
        use_osrm=False,
    )
    plan = solve_vrptw(stops, vehicle, now=now)
    assert len(plan.assigned_stops) == 2
    assert len(plan.unassigned_stops) == 1
    assert plan.unassigned_stops[0]["listing_id"] == "s3-too-heavy"
    assert plan.total_distance_km > 0

    leg = estimate_road_leg(19.0178, 72.8302, 19.0195, 72.8432, use_osrm=False)
    assert leg["is_road_distance"] is False
    assert leg["provider"] == "haversine_straight_line_fallback"


def test_advanced_sustainability_net_benefit_calculation():
    cols = [
        {
            "id": "c1",
            "donor_id": "d1",
            "status": "completed",
            "actual_redistributed_weight_kg": 40.0,
            "created_at": "2026-12-17T10:00:00+00:00",
            "pickup_confirmed_at": "2026-12-17T10:30:00+00:00",
        },
        {
            "id": "c2",
            "donor_id": "d1",
            "status": "completed",
            "actual_redistributed_weight_kg": 20.0,
            "created_at": "2026-12-17T11:00:00+00:00",
            "pickup_confirmed_at": "2026-12-17T11:20:00+00:00",
        },
    ]
    listings = [
        {"id": "l1", "status": "completed", "quantity": 40},
        {"id": "l2", "status": "completed", "quantity": 20},
        {"id": "l3", "status": "expired", "quantity": 10},
    ]
    demands = [{"required_quantity": 100, "fulfilled_quantity": 60, "status": "open"}]
    metrics = compute_advanced_sustainability_metrics(
        cols, listings, demands, estimated_transport_km=10.0
    )
    assert metrics.illustrative_avoided_emissions_kg_co2e == 150.0
    assert metrics.estimated_transport_emissions_kg_co2e == 2.1
    assert metrics.estimated_net_environmental_benefit_kg_co2e == 147.9
    assert metrics.repeat_donor_rate_percent == 100.0
    assert metrics.demand_fulfilment_rate_percent == 60.0

