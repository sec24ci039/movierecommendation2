# ReelBay — REST API Documentation

Base URL: `/api/v1`

## Health
- `GET /health` — Database connectivity, service status, and `tmdbConfigured` boolean.

## Authentication (`/auth`)
- `POST /auth/register` — Register new viewer account (`email`, `username`, `password`, `displayName`). Sets HTTP-only cookies and returns `{ user, accessToken, refreshToken }`.
- `POST /auth/login` — Authenticate via `identifier` (email or username) and `password`.
- `POST /auth/refresh` — Rotate refresh token session and issue fresh access token.
- `POST /auth/logout` — Revoke session and clear cookies.
- `GET /auth/me` *(Auth)* — Fetch authenticated user profile.
- `PATCH /auth/me` *(Auth)* — Update display name, avatar, language, subtitle, autoplay, quality, and playback rate preferences.
- `POST /auth/verify-email/request` *(Auth)* & `POST /auth/verify-email/confirm` — Email verification token workflow.
- `POST /auth/forgot-password` & `POST /auth/reset-password` — Password reset workflow.

## Catalog & Discovery (`/catalog`)
- `GET /catalog/settings` — Public platform branding & settings.
- `GET /catalog/taxonomies` — Genres, languages, and countries.
- `GET /catalog/home` — Hero carousel, trending, Top 10, latest releases, Tamil/Hindi/Korean/Anime, and recommended feeds.
- `GET /catalog/browse` — Multi-facet search & filtering (`type`, `genre`, `language`, `country`, `year`, `minRating`, `sort`, `q`, `page`, `limit`).
- `GET /catalog/autocomplete?q=...` — Debounced search suggestions.
- `GET /catalog/movies/:id` — Movie details, cast/crew, trailer, recommendations, reviews, and configured streaming sources.
- `GET /catalog/tv/:id` — TV series details, seasons, cast/crew, and recommendations.
- `GET /catalog/tv/:id/season/:seasonNumber?episode=...` — Season episodes and configured sources for the active episode.
- `POST /catalog/reviews` *(Auth)* — Submit review and optional 1–10 rating.

## TMDB Proxy (`/tmdb`)
- `GET /tmdb/status` — Configuration status & official attribution text.
- `GET /tmdb/feeds/:feed?page=1` — Proxy for `trending_day`, `trending_week`, `popular_movies`, `top_rated_movies`, `upcoming_movies`, `now_playing_movies`, `popular_tv`, `top_rated_tv`, `tamil_movies`, `hindi_movies`, `telugu_movies`, `malayalam_movies`, `kannada_movies`, `english_movies`, `korean_dramas`, `anime`.

## User Library & Progress (`/user`) *(Auth Required)*
- `GET /user/watchlist`, `POST /user/watchlist/toggle`
- `GET /user/favourites`, `POST /user/favourites/toggle`
- `GET /user/continue-watching`, `POST /user/progress`
- `GET /user/history`, `POST /user/history`, `DELETE /user/history`
- `GET /user/search-history`
- `POST /user/sync` — Merge guest `localStorage` state on sign-in.

## Player & Telemetry (`/player`)
- `GET /player/sources/movie/:movieId` — Returns ONLY enabled, configured playback sources.
- `GET /player/sources/episode/:episodeId` — Returns ONLY enabled, configured episode playback sources.
- `POST /player/telemetry` — Records `VERIFIED` or `FAILED` playback reports (never promotes cross-origin iframes to `VERIFIED` blindly).

## Admin Control Center (`/admin`) *(Admin Role Required)*
- `GET /admin/stats` — Totals, DAU/MAU, most watched, popular searches, recent failures.
- `GET/POST /admin/movies`, `POST /admin/movies/import-tmdb`, `PATCH/DELETE /admin/movies/:id`
- `GET/POST /admin/series`, `POST /admin/series/import-tmdb`, `POST /admin/series/:id/episodes`, `DELETE /admin/series/:id`
- `GET/POST /admin/providers`, `PATCH/DELETE /admin/providers/:id`
- `GET/POST /admin/sources`, `POST /admin/sources/:id/verify`, `DELETE /admin/sources/:id`
- `GET /admin/users`, `PATCH /admin/users/:id`
- `GET /admin/logs`, `POST /admin/genres`, `POST /admin/languages`, `PUT /admin/settings`
