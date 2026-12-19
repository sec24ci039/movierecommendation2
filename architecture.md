# ReelBay — System Architecture

## 1. High-Level Topology

```
[ Browser / Mobile PWA ]
        │
        ▼
[ Nginx / Cloudflare Pages ] ──► Serves React SPA (Vite bundle, code-split routes)
        │
        ▼ /api/v1/*
[ Express.js API Server (TypeScript) ]
   ├── Helmet, CSP, CORS, Compression, Rate Limiter
   ├── Auth & RBAC Middleware (JWT + HTTP-only Session Cookies)
   ├── Zod Request Validation
   ├── TMDB Proxy Service (In-memory / Redis cache, retry + AbortSignal)
   ├── Modular Streaming Provider Registry (28+ provider slots)
   └── Prisma Client ──► [ PostgreSQL ]
```

## 2. Directory Layout

```
reelbay/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── types/
│   │   └── utils/
│   ├── index.html
│   └── package.json
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── providers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   └── package.json
├── shared/
│   └── src/
├── tests/
├── docs/
├── docker/
├── docker-compose.yml
├── .env.example
└── README.md
```

## 3. Streaming Provider & Player Separation of Concerns
- **Metadata vs. Media**: TMDB supplies catalog metadata, credits, trailers, and external watch-provider info. Authorized playback streams come strictly from database-backed `StreamingProviders` and `StreamingSources`.
- **Verification Integrity**: A source's existence never implies playback success. Direct media sources track health (`unknown`, `verified`, `failed`) via playback telemetry and explicit checks; cross-origin `iframe` sources remain `unknown` unless a supported postMessage player event API confirms readiness.
- **Guest vs. Authenticated State**: Guests persist `watchlist`, `favourites`, `continueWatching`, `searchHistory`, and `preferences` in `localStorage`. Signing in merges/syncs state to PostgreSQL via `/api/v1/user/sync`.

## 4. Phase 0 Baseline Note
Workspace `c:\Users\abivi\Downloads\antigravityvideostreamingwebsite` was empty upon inspection; no prior source files existed to back up. Git was initialized at project start.
