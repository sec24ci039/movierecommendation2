# ReelBay — PostgreSQL Database Documentation

## Overview
ReelBay uses PostgreSQL 16 managed through Prisma ORM (`backend/prisma/schema.prisma`). The schema includes all 23 core domain tables plus normalized many-to-many genre join tables (`movie_genres`, `tv_series_genres`).

## Tables Summary
1. `roles` — RBAC roles (`USER`, `ADMIN`).
2. `users` — User accounts, credentials (`password_hash`), preferences (`preferred_language`, `preferred_subtitle`, `autoplay_next`, `default_quality`, `default_playback_rate`), verification/reset tokens, suspension flags.
3. `sessions` — Hashed refresh tokens, device metadata (`user_agent`, `ip_address`), expiration and revocation timestamps.
4. `genres` — Unified movie/TV genres mapped to TMDB IDs and URL slugs.
5. `languages` — ISO 639-1 languages (`ta`, `hi`, `te`, `ml`, `kn`, `en`, `ko`, `ja`, etc.).
6. `countries` — ISO 3166-1 countries.
7. `movies` — Curated & TMDB-imported movies with metadata, cast/crew JSON, watch provider JSON, quality, featured/trending flags, and publishing status.
8. `tv_series` — TV series metadata, season/episode counts, cast/crew JSON, status.
9. `seasons` — Series seasons with unique `[tv_series_id, season_number]`.
10. `episodes` — Season episodes with unique `[season_id, episode_number]` and composite index `[tv_series_id, season_number, episode_number]`.
11. `streaming_providers` — 28+ modular streaming provider definitions with priority, enablement, configuration state, and health status (`UNKNOWN`, `CONFIGURED`, `VERIFIED`, `FAILED`).
12. `streaming_sources` — Per-movie or per-episode authorized playback URLs (`MP4`, `WEBM`, `HLS`, `IFRAME`) with verification state and failure tracking.
13. `subtitles` — WebVTT/SRT subtitle tracks linked to movies, episodes, or specific sources.
14. `watch_history` — Chronological user watch log.
15. `watch_progress` — Per-user resume position (`position_seconds`, `duration_seconds`, `completed`, `last_provider_id`) with unique constraints per movie and per episode.
16. `watchlists` — Saved titles per user.
17. `favourites` — Liked titles per user.
18. `search_history` — User & global search queries for recently searched titles and analytics.
19. `reviews` — User comments/reviews with spoiler flag and moderation visibility.
20. `ratings` — User 1–10 score per title (`[user_id, media_type, movie_id]` / `[user_id, media_type, tv_series_id]`).
21. `analytics_events` — Telemetry (`PLAY_START`, `PLAY_ERROR`, `PLAY_VERIFIED`, `SERVER_SWITCH`, `SEARCH`, `VIEW_DETAIL`).
22. `admin_logs` — Audit trail for administrative mutations.
23. `application_settings` — Global platform settings (`site_name`, `logo_url`, `favicon_url`, `theme_accent`, `default_language`, `maintenance_mode`, `homepage_sections_json`).

## Files
- Prisma Schema: [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma)
- Raw SQL DDL: [`docs/database_schema.sql`](./database_schema.sql)
- Initial Migration: [`backend/prisma/migrations/0001_init/migration.sql`](../backend/prisma/migrations/0001_init/migration.sql)
- ER Diagram: [`docs/er_diagram.md`](./er_diagram.md)
