# ReelBay — Deployment Guide (GitHub + Supabase + Render + Cloudflare Pages)

This guide deploys the full ReelBay stack using **GitHub**, **Supabase** (PostgreSQL + optional Storage), **Render** (Docker Backend API), and **Cloudflare Pages** (Frontend SPA).

---

## Step 1 — Push Repository to GitHub
1. Verify sensitive local files are ignored (`backend/.env`, `backend/.pglite-data/`):
   ```bash
   git status
   ```
2. Commit and push to your GitHub `main` branch:
   ```bash
   git add .
   git commit -m "Configure Supabase + Render + Cloudflare Pages deployment"
   git push -u origin main
   ```

---

## Step 2 — Get Your Supabase Secrets (`ksafvegdbmoopqbgejll`)
1. Reset or copy your Supabase database password:
   `https://supabase.com/dashboard/project/ksafvegdbmoopqbgejll/database/settings`
2. Build your **Session Pooler** URI (IPv4, port `5432`, required by Render and `prisma migrate deploy`):
   ```text
   postgresql://postgres.ksafvegdbmoopqbgejll:<YOUR_DB_PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require
   ```
3. *(Optional, for persistent video/subtitle uploads in `/admin`)* Copy your **Secret key** (`sb_secret_...`) from:
   `https://supabase.com/dashboard/project/ksafvegdbmoopqbgejll/settings/api-keys`

---

## Step 3 — Deploy Backend API on Render
1. Log in to **Render** (`https://dashboard.render.com`) and click **New → Blueprint**.
2. Connect your GitHub repository (`sec24ci039/movierecommendation2`). Render detects [`render.yaml`](../render.yaml) and creates **`reelbay-api`** using [`docker/backend.Dockerfile`](../docker/backend.Dockerfile).
3. Enter the prompted environment values (`sync: false`):
   - `DATABASE_URL`: your Supabase Session Pooler (`:5432`) URI from Step 2
   - `APP_ORIGIN`: temporary `http://localhost:5173` (update after Step 4 with your exact Cloudflare Pages URL)
   - `TMDB_API_KEY`: your TMDB v3 API Key
   - `TMDB_READ_ACCESS_TOKEN`: your TMDB Read Access Token
   - `ADMIN_BOOTSTRAP_EMAIL`: e.g. `admin@yourdomain.com`
   - `ADMIN_BOOTSTRAP_PASSWORD`: strong password (8+ characters)
   - `SUPABASE_SECRET_KEY`: *(optional)* your Supabase Secret key for persistent Supabase Storage media uploads
4. Wait for deploy to complete. On startup, [`docker/backend.Dockerfile`](../docker/backend.Dockerfile) automatically runs:
   - `npx prisma migrate deploy` (applies `0001_init`, `0002_next_level`, and `0003_supabase_rls` enabling RLS on all 26 `public` tables in Supabase)
   - `ensureBootstrapData()` & `syncBuiltinProviders()` (creates `USER`/`ADMIN` roles, genres, languages, countries, 30 streaming provider slots, and your initial admin account).
5. Verify health endpoint:
   `https://<your-render-service>.onrender.com/api/v1/health` → returns `"status": "ok"`, `"database": "connected"`, `"tmdbConfigured": true`.

---

## Step 4 — Deploy Frontend on Cloudflare Pages
1. Log in to **Cloudflare Dashboard** → **Workers & Pages** → **Create → Pages → Connect to Git**.
2. Select your GitHub repository and configure:
   - **Production branch**: `main`
   - **Build command**:
     ```bash
     npm run build --workspace=shared && npm run build --workspace=frontend
     ```
   - **Build output directory**: `frontend/dist`
3. Under **Environment variables (Production)**, add:
   - `NODE_VERSION` = `22`
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api/v1`
   - `VITE_APP_NAME` = `ReelBay`
4. Deploy! SPA routing is handled automatically by [`frontend/public/_redirects`](../frontend/public/_redirects).

---

## Step 5 — Final CORS & Cookie Sync
1. Copy your deployed Cloudflare Pages URL (e.g. `https://movierecommendation2.pages.dev`).
2. In Render Dashboard → `reelbay-api` → **Environment**, set `APP_ORIGIN` to that exact URL (no trailing slash) and save to trigger a restart.
3. Visit your Cloudflare Pages URL and sign in with `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`.
