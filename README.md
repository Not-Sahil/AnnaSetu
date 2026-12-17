# AnnaSetu — Intelligent Food Waste Redistribution Platform

**Tagline:** *Bridging Surplus Food with Communities in Need.*  
**Domain:** Environment & Sustainability (Food Waste Redistribution)

AnnaSetu is a full-stack web application connecting surplus food donors (restaurants, hotels, hostels, caterers, bakeries, grocery stores) with verified food collectors (NGOs, food banks, shelters, community kitchens) using structured safety declarations, live urgency countdowns, atomic PostgreSQL double-booking prevention, interactive OpenStreetMap discovery, explainable location-based matching, and verified environmental impact analytics.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React 18 + Vite + TypeScript + Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod, Recharts, React Leaflet (OpenStreetMap), Framer Motion, Sonner, Supabase JS SDK.
- **Backend (`backend/`)**: Python 3.11 + FastAPI + Pydantic + Uvicorn + PyJWT + Supabase Python SDK for intelligent weighted matching, Haversine distance/feasibility checks, food safety rule evaluation, and verified impact analytics.
- **Database & Auth (`supabase/`)**: PostgreSQL + Supabase Auth + Supabase Realtime + Supabase Storage (`food-images` bucket) + Row Level Security (RLS) + `SECURITY DEFINER` transactional RPCs with `FOR UPDATE` row locks and partial unique indexes.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for system layers, schema relationships, and future extension hooks.

---

## Local Development Setup

### 1. Database & Supabase Setup

1. Create a free-tier project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the migrations in order:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_rls_and_storage.sql`
   3. `supabase/migrations/003_atomic_rpcs_and_views.sql`
   4. `supabase/migrations/004_demo_reset_and_schedule.sql`
   5. *(Optional incremental patches if upgrading an existing DB: `005` through `008`)*
3. (Optional) Seed demo auth users & dynamic Mumbai/Navi Mumbai demo listings:
   - Configure `backend/.env` (see `backend/.env.example`)
   - Run `python backend/scripts/seed_demo.py`
   - Execute `supabase/seed/demo_seed.sql` in the Supabase SQL Editor.

### 2. Backend Setup (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs: `http://localhost:8000/docs`

### 3. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

> **Local Mock Mode Note:** If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are left blank in `frontend/.env`, AnnaSetu automatically runs in a clearly labelled **Local Mock Mode** using browser `localStorage` so you can inspect dashboards, maps, and the guided demo locally. Configure Supabase `.env` for live PostgreSQL concurrency, RLS, Storage, and cross-device Realtime.

---

## Automated Testing

### Backend (`pytest`)
```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`vitest`, `eslint`, `tsc` + `vite build`, `playwright`)
```bash
cd frontend
npm test
npm run lint
npm run build
```

---

## Documentation

- [Architecture & Security Design](docs/ARCHITECTURE.md)
- [Deployment Guide (Vercel/Netlify + Render + Supabase)](docs/DEPLOYMENT.md)
- [Hackathon Live Demo Script](docs/DEMO_GUIDE.md)
- [Backend API Guide](backend/README.md)

