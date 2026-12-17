# AnnaSetu Deployment Guide (Free-Tier Compatible)

## 1. Database & Storage (Supabase)

1. Provision a Supabase project and note:
   - `Project URL` (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - `anon public key` (`VITE_SUPABASE_ANON_KEY`)
   - `service_role key` (`SUPABASE_SERVICE_ROLE_KEY` — **backend only, never frontend**)
   - `JWT Secret` (`SUPABASE_JWT_SECRET`)
2. Run SQL migrations `001` through `004` in order via the Supabase SQL Editor (migrations `005`–`008` are idempotent incremental patches also folded into `002`–`003`).
3. Verify the `food-images` bucket was created under **Storage** (5 MB limit, JPEG/PNG/WebP).
4. Under **Database -> Replication**, confirm Realtime is enabled for `food_listings`, `collection_requests`, `collections`, and `notifications`.
5. Run `backend/scripts/seed_demo.py` and `supabase/seed/demo_seed.sql` to populate isolated Mumbai/Navi Mumbai demo accounts.

## 2. Backend API (Render)

1. Create a **Web Service** on Render pointing to the `backend/` root directory.
2. **Build Command:** `pip install -r requirements.txt`
3. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set Environment Variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_JWT_ISSUER` (`https://<your-ref>.supabase.co/auth/v1`)
   - `SUPABASE_JWT_SECRET`
   - `ALLOWED_ORIGINS` (your deployed Vercel/Netlify origin, e.g. `https://annasetu.vercel.app`)

## 3. Frontend (Vercel or Netlify)

1. Point the project root to `frontend/`.
2. **Build Command:** `npm run build`
3. **Output Directory:** `dist`
4. Configure SPA rewrites (`/* -> /index.html`) for React Router.
5. Set Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` (your Render backend URL)

