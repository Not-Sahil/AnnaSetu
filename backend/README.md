# AnnaSetu FastAPI Backend

Dedicated Python backend for intelligent matching, Haversine straight-line distance & feasibility checks, structured food safety screening, and environmental impact analytics.

## Endpoints

- `GET /api/health` — Service & Supabase connectivity status
- `POST /api/matching/calculate` — Protected (Supabase JWT); score compatibility between a listing and collector
- `GET /api/matching/recommendations` — Protected (Collector JWT); ranked eligible food listings
- `GET /api/matching/listings/{listing_id}/collectors` — Protected (Donor owner JWT); recommended collectors for a listing
- `GET /api/analytics/impact` — Verified completed collection totals (optional `days` filter)
- `POST /api/analytics/estimate` — Interactive environmental impact simulator (`0.4 kg/meal`, `2.5 kg CO2e/kg`)

## Running Locally

```bash
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

## Running Tests

```bash
.\.venv\Scripts\python.exe -m pytest -v
```

