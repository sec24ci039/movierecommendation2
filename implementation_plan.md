# ReelBay — Master Implementation Plan

## 1. Phase 0 Findings
Inspection of `c:\Users\abivi\Downloads\antigravityvideostreamingwebsite` confirmed the directory was initially empty with no existing source files or `.git` repository. A fresh Git repository was initialized as the baseline before creating project files.

## 2. Architecture Overview
ReelBay is built as a decoupled full-stack OTT streaming platform:
- **Frontend (`frontend/`)**: React 18/19 + Vite + TypeScript + Tailwind CSS + React Router + TanStack Query + Zustand + Lucide React + Framer Motion + HLS.js.
- **Backend (`backend/`)**: Node.js + Express.js + TypeScript + Prisma ORM (PostgreSQL) + Zod + Helmet + Compression + Express Rate Limit + JWT/HTTP-only cookie sessions + Argon2/bcrypt password hashing + optional Redis caching with in-memory TTL fallback.
- **Shared (`shared/`)**: Shared TypeScript contracts, provider interfaces, error codes, and pagination/filter types.
- **Infrastructure (`docker/`, `nginx/`, `.github/`)**: Multi-stage Dockerfiles, `docker-compose.yml` (Postgres, Redis, Backend, Frontend/Nginx), Cloudflare Pages frontend config, and GitHub Actions CI.

## 3. Core Subsystems
1. **TMDB Metadata Proxy & Regional Discovery (`backend/src/services/tmdb.service.ts`)**:
   - Server-side proxy using `TMDB_READ_ACCESS_TOKEN` / `TMDB_API_KEY` (never exposed to browser).
   - Graceful degradation / clear configuration status (`TMDB_CONFIGURED: false`) when credentials are missing, while keeping locally seeded catalog, admin-managed titles, and all non-TMDB features functional.
2. **Modular 28+ Streaming Provider Engine (`backend/src/providers/`, `backend/src/services/provider.service.ts`)**:
   - Unified `StreamingProvider` contract supporting HTML5 MP4, WebM, HLS (`.m3u8`), official iframe embeds, CDN, cloud storage, and self-hosted media.
   - Pre-registered modular provider slots (28+ extensible provider adapters in registry), disabled/unconfigured by default until authorized media URLs are configured in `/admin/providers`.
   - Honest state model: `configured` | `verified` | `failed` | `unknown`. Viewers only see sources attached to the title/episode with a configured URL; unconfigured providers remain admin-only.
3. **Custom Video Player (`frontend/src/components/player/ReelBayPlayer.tsx`)**:
   - Direct media mode (HLS.js + HTML5 `<video>`) with full custom controls, keyboard shortcuts, WebVTT subtitles, quality & audio track switching, PiP, resume playback, next-episode autoplay, and automatic fallback across configured direct sources.
   - Iframe embed mode displaying only container-level controls (fullscreen, server switcher, episode switcher) without misleading unsupported controls.
4. **Database & Auth (`backend/prisma/schema.prisma`)**:
   - Full PostgreSQL schema covering all 23 entities, indexes, roles (`USER`, `ADMIN`), sessions, watchlists, favourites, progress sync, reviews, ratings, analytics events, admin logs, and site settings.
5. **Admin Control Center (`/admin/*`)**:
   - Protected by RBAC middleware (`requireAuth`, `requireAdmin`) and audit-logged in `AdminLogs`.
6. **Testing & Verification**:
   - Vitest + Supertest API/unit tests, frontend Vitest tests, Playwright E2E, and live browser verification across desktop, tablet, and mobile viewports (`360x800`, `390x844`, `768x1024`, `1366x768`, `1920x1080`).
