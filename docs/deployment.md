# ReelBay — Deployment Guide (GitHub + Render + Cloudflare Pages)

This guide deploys the full ReelBay stack using only **GitHub**, **Render** (Managed PostgreSQL + Backend API), and **Cloudflare Pages** (Frontend SPA).

---

## Step 1 — Push Repository to GitHub
1. Verify sensitive local files are ignored (`backend/.env`, `backend/.pglite-data/`):
   ```bash
   git status
   ```
2. Commit and push to your GitHub repository:
   ```bash
   git add .
   git commit -m "Deployable ReelBay full-stack release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## Step 2 — Deploy PostgreSQL + Backend API on Render
1. Log in to **Render** (`https://dashboard.render.com`) and click **New → Blueprint**.
2. Connect your GitHub repository. Render automatically detects [`render.yaml`](../render.yaml), which provisions:
   - **`reelbay-db`**: Managed PostgreSQL 16 database.
   - **`reelbay-api`**: Docker Web Service built from [`docker/backend.Dockerfile`](../docker/backend.Dockerfile).
3. When Render prompts for environment values (`sync: false`), enter:
   - `APP_ORIGIN`: temporary `https://reelbay.pages.dev` (update after Step 3 with your exact Cloudflare Pages URL)
   - `TMDB_API_KEY`: your TMDB API Key
   - `TMDB_READ_ACCESS_TOKEN`: your TMDB Read Access Token
   - `ADMIN_BOOTSTRAP_EMAIL`: e.g. `admin@yourdomain.com`
   - `ADMIN_BOOTSTRAP_PASSWORD`: strong password (8+ characters)
4. Wait for deploy to complete. On startup, the container automatically runs:
   - `npx prisma migrate deploy` (creates all 24 PostgreSQL tables & indexes)
   - `ensureBootstrapData()` & `syncBuiltinProviders()` (creates `USER`/`ADMIN` roles, genres, languages, countries, 30 streaming provider slots, and your initial admin account).
5. Verify health endpoint:
   `https://<your-render-service>.onrender.com/api/v1/health` → should return `"status": "ok"`, `"database": "connected"`, `"tmdbConfigured": true`.

---

## Step 3 — Deploy Frontend on Cloudflare Pages
1. Log in to **Cloudflare Dashboard** → **Workers & Pages** → **Create → Pages → Connect to Git**.
2. Select your GitHub repository and configure:
   - **Production branch**: `main`
   - **Build command**:
     ```bash
     npm run build --workspace=shared && npm run build --workspace=frontend
     ```
   - **Build output directory**: `frontend/dist`
3. Under **Environment variables (Production)**, add:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api/v1`
4. Deploy! SPA routing is handled automatically by [`frontend/public/_redirects`](../frontend/public/_redirects).

---

## Step 4 — Final CORS & Cookie Sync
1. Copy your deployed Cloudflare Pages URL (e.g. `https://reelbay.pages.dev` or your custom domain).
2. In Render Dashboard → `reelbay-api` → **Environment**, set `APP_ORIGIN` to that exact URL (comma-separated if you also attach a custom domain) and save to trigger a quick restart.
3. Visit your Cloudflare Pages URL, sign in with `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`, and start managing content & authorized streams in `/admin`.
