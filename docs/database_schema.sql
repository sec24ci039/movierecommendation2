-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('MOVIE', 'TV');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('PUBLISHED', 'DRAFT', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProviderType" AS ENUM ('MP4', 'WEBM', 'HLS', 'IFRAME', 'CLOUD', 'CDN', 'SELF_HOSTED');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('MP4', 'WEBM', 'HLS', 'IFRAME');

-- CreateEnum
CREATE TYPE "HealthStatus" AS ENUM ('UNKNOWN', 'CONFIGURED', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "SubtitleFormat" AS ENUM ('VTT', 'SRT');

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "name" "RoleName" NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "avatar_url" TEXT,
    "role_id" TEXT NOT NULL,
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verify_token" TEXT,
    "reset_password_token" TEXT,
    "reset_password_expiry" TIMESTAMP(3),
    "is_suspended" BOOLEAN NOT NULL DEFAULT false,
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "preferred_subtitle" TEXT NOT NULL DEFAULT 'en',
    "autoplay_next" BOOLEAN NOT NULL DEFAULT true,
    "auto_preview_trailer" BOOLEAN NOT NULL DEFAULT false,
    "default_quality" TEXT NOT NULL DEFAULT 'AUTO',
    "default_playback_rate" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "last_active_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "viewer_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatar_color" TEXT NOT NULL DEFAULT '#A3FF12',
    "is_kids" BOOLEAN NOT NULL DEFAULT false,
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "viewer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "genres" (
    "id" TEXT NOT NULL,
    "tmdb_id" INTEGER,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'BOTH',

    CONSTRAINT "genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "native_name" TEXT,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "countries" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movies" (
    "id" TEXT NOT NULL,
    "tmdb_id" INTEGER,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "original_title" TEXT,
    "tagline" TEXT,
    "overview" TEXT,
    "poster_path" TEXT,
    "backdrop_path" TEXT,
    "release_date" TIMESTAMP(3),
    "runtime" INTEGER,
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "tmdb_vote_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tmdb_vote_count" INTEGER NOT NULL DEFAULT 0,
    "popularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quality" TEXT NOT NULL DEFAULT 'HD',
    "trailer_url" TEXT,
    "imdb_id" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "is_trending" BOOLEAN NOT NULL DEFAULT false,
    "original_language_code" TEXT,
    "country_code" TEXT,
    "cast_json" JSONB,
    "crew_json" JSONB,
    "watch_providers_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "movies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_genres" (
    "movie_id" TEXT NOT NULL,
    "genre_id" TEXT NOT NULL,

    CONSTRAINT "movie_genres_pkey" PRIMARY KEY ("movie_id","genre_id")
);

-- CreateTable
CREATE TABLE "tv_series" (
    "id" TEXT NOT NULL,
    "tmdb_id" INTEGER,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "original_title" TEXT,
    "tagline" TEXT,
    "overview" TEXT,
    "poster_path" TEXT,
    "backdrop_path" TEXT,
    "first_air_date" TIMESTAMP(3),
    "last_air_date" TIMESTAMP(3),
    "number_of_seasons" INTEGER NOT NULL DEFAULT 1,
    "number_of_episodes" INTEGER NOT NULL DEFAULT 0,
    "episode_runtime" INTEGER,
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "tmdb_vote_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tmdb_vote_count" INTEGER NOT NULL DEFAULT 0,
    "popularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quality" TEXT NOT NULL DEFAULT 'HD',
    "trailer_url" TEXT,
    "imdb_id" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "is_trending" BOOLEAN NOT NULL DEFAULT false,
    "original_language_code" TEXT,
    "country_code" TEXT,
    "cast_json" JSONB,
    "crew_json" JSONB,
    "watch_providers_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tv_series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tv_series_genres" (
    "tv_series_id" TEXT NOT NULL,
    "genre_id" TEXT NOT NULL,

    CONSTRAINT "tv_series_genres_pkey" PRIMARY KEY ("tv_series_id","genre_id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" TEXT NOT NULL,
    "tv_series_id" TEXT NOT NULL,
    "tmdb_id" INTEGER,
    "season_number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "overview" TEXT,
    "poster_path" TEXT,
    "air_date" TIMESTAMP(3),
    "episode_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "episodes" (
    "id" TEXT NOT NULL,
    "tv_series_id" TEXT NOT NULL,
    "season_id" TEXT NOT NULL,
    "tmdb_id" INTEGER,
    "season_number" INTEGER NOT NULL,
    "episode_number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "overview" TEXT,
    "still_path" TEXT,
    "air_date" TIMESTAMP(3),
    "runtime" INTEGER,
    "intro_start_seconds" INTEGER,
    "intro_end_seconds" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "episodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "streaming_providers" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "ProviderType" NOT NULL DEFAULT 'HLS',
    "base_url" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 100,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "is_configured" BOOLEAN NOT NULL DEFAULT false,
    "health_status" "HealthStatus" NOT NULL DEFAULT 'UNKNOWN',
    "supports_auto_quality" BOOLEAN NOT NULL DEFAULT true,
    "supports_subtitles" BOOLEAN NOT NULL DEFAULT true,
    "supports_position_sync" BOOLEAN NOT NULL DEFAULT true,
    "last_checked_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "streaming_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "streaming_sources" (
    "id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "movie_id" TEXT,
    "episode_id" TEXT,
    "label" TEXT NOT NULL,
    "source_type" "SourceType" NOT NULL,
    "media_url" TEXT NOT NULL,
    "quality" TEXT NOT NULL DEFAULT 'AUTO',
    "language_code" TEXT NOT NULL DEFAULT 'en',
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "verification_state" "HealthStatus" NOT NULL DEFAULT 'CONFIGURED',
    "last_verified_at" TIMESTAMP(3),
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "headers_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "streaming_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subtitles" (
    "id" TEXT NOT NULL,
    "movie_id" TEXT,
    "episode_id" TEXT,
    "source_id" TEXT,
    "language_code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "format" "SubtitleFormat" NOT NULL DEFAULT 'VTT',
    "url" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subtitles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watch_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "episode_id" TEXT,
    "tmdb_id" INTEGER,
    "title_snapshot" TEXT NOT NULL,
    "poster_snapshot" TEXT,
    "watched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watch_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watch_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "episode_id" TEXT,
    "tmdb_id" INTEGER,
    "season_number" INTEGER,
    "episode_number" INTEGER,
    "title_snapshot" TEXT NOT NULL,
    "poster_snapshot" TEXT,
    "position_seconds" INTEGER NOT NULL DEFAULT 0,
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "last_provider_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "watch_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watchlists" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "tmdb_id" INTEGER,
    "title_snapshot" TEXT NOT NULL,
    "poster_snapshot" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watchlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favourites" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "tmdb_id" INTEGER,
    "title_snapshot" TEXT NOT NULL,
    "poster_snapshot" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favourites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "query" TEXT NOT NULL,
    "results_count" INTEGER NOT NULL DEFAULT 0,
    "searched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "content" TEXT NOT NULL,
    "is_spoiler" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ratings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "movie_id" TEXT,
    "tv_series_id" TEXT,
    "score" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "event_type" TEXT NOT NULL,
    "media_type" "MediaType",
    "target_id" TEXT,
    "provider_id" TEXT,
    "metadata_json" JSONB,
    "ip_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_logs" (
    "id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "details_json" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'default',
    "site_name" TEXT NOT NULL DEFAULT 'ReelBay',
    "logo_url" TEXT,
    "favicon_url" TEXT,
    "theme_accent" TEXT NOT NULL DEFAULT '#A3FF12',
    "default_language" TEXT NOT NULL DEFAULT 'en',
    "maintenance_mode" BOOLEAN NOT NULL DEFAULT false,
    "homepage_sections_json" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_username_idx" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "users_last_active_at_idx" ON "users"("last_active_at");

-- CreateIndex
CREATE INDEX "viewer_profiles_user_id_idx" ON "viewer_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refresh_token_hash_key" ON "sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "genres_tmdb_id_key" ON "genres"("tmdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "genres_slug_key" ON "genres"("slug");

-- CreateIndex
CREATE INDEX "genres_slug_idx" ON "genres"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "languages_code_key" ON "languages"("code");

-- CreateIndex
CREATE UNIQUE INDEX "countries_code_key" ON "countries"("code");

-- CreateIndex
CREATE UNIQUE INDEX "movies_tmdb_id_key" ON "movies"("tmdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "movies_slug_key" ON "movies"("slug");

-- CreateIndex
CREATE INDEX "movies_status_popularity_idx" ON "movies"("status", "popularity" DESC);

-- CreateIndex
CREATE INDEX "movies_is_featured_status_idx" ON "movies"("is_featured", "status");

-- CreateIndex
CREATE INDEX "movies_is_trending_status_idx" ON "movies"("is_trending", "status");

-- CreateIndex
CREATE INDEX "movies_original_language_code_idx" ON "movies"("original_language_code");

-- CreateIndex
CREATE INDEX "movies_release_date_idx" ON "movies"("release_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "tv_series_tmdb_id_key" ON "tv_series"("tmdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "tv_series_slug_key" ON "tv_series"("slug");

-- CreateIndex
CREATE INDEX "tv_series_status_popularity_idx" ON "tv_series"("status", "popularity" DESC);

-- CreateIndex
CREATE INDEX "tv_series_is_featured_status_idx" ON "tv_series"("is_featured", "status");

-- CreateIndex
CREATE INDEX "tv_series_is_trending_status_idx" ON "tv_series"("is_trending", "status");

-- CreateIndex
CREATE INDEX "tv_series_original_language_code_idx" ON "tv_series"("original_language_code");

-- CreateIndex
CREATE INDEX "seasons_tv_series_id_idx" ON "seasons"("tv_series_id");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_tv_series_id_season_number_key" ON "seasons"("tv_series_id", "season_number");

-- CreateIndex
CREATE INDEX "episodes_tv_series_id_season_number_episode_number_idx" ON "episodes"("tv_series_id", "season_number", "episode_number");

-- CreateIndex
CREATE UNIQUE INDEX "episodes_season_id_episode_number_key" ON "episodes"("season_id", "episode_number");

-- CreateIndex
CREATE UNIQUE INDEX "streaming_providers_key_key" ON "streaming_providers"("key");

-- CreateIndex
CREATE INDEX "streaming_providers_priority_idx" ON "streaming_providers"("priority");

-- CreateIndex
CREATE INDEX "streaming_providers_is_enabled_is_configured_idx" ON "streaming_providers"("is_enabled", "is_configured");

-- CreateIndex
CREATE INDEX "streaming_sources_movie_id_is_enabled_idx" ON "streaming_sources"("movie_id", "is_enabled");

-- CreateIndex
CREATE INDEX "streaming_sources_episode_id_is_enabled_idx" ON "streaming_sources"("episode_id", "is_enabled");

-- CreateIndex
CREATE INDEX "streaming_sources_provider_id_idx" ON "streaming_sources"("provider_id");

-- CreateIndex
CREATE INDEX "subtitles_movie_id_idx" ON "subtitles"("movie_id");

-- CreateIndex
CREATE INDEX "subtitles_episode_id_idx" ON "subtitles"("episode_id");

-- CreateIndex
CREATE INDEX "subtitles_source_id_idx" ON "subtitles"("source_id");

-- CreateIndex
CREATE INDEX "watch_history_user_id_watched_at_idx" ON "watch_history"("user_id", "watched_at" DESC);

-- CreateIndex
CREATE INDEX "watch_progress_user_id_updated_at_idx" ON "watch_progress"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "watch_progress_user_id_media_type_movie_id_key" ON "watch_progress"("user_id", "media_type", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "watch_progress_user_id_media_type_episode_id_key" ON "watch_progress"("user_id", "media_type", "episode_id");

-- CreateIndex
CREATE INDEX "watchlists_user_id_created_at_idx" ON "watchlists"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "watchlists_user_id_media_type_movie_id_key" ON "watchlists"("user_id", "media_type", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "watchlists_user_id_media_type_tv_series_id_key" ON "watchlists"("user_id", "media_type", "tv_series_id");

-- CreateIndex
CREATE INDEX "favourites_user_id_created_at_idx" ON "favourites"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "favourites_user_id_media_type_movie_id_key" ON "favourites"("user_id", "media_type", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "favourites_user_id_media_type_tv_series_id_key" ON "favourites"("user_id", "media_type", "tv_series_id");

-- CreateIndex
CREATE INDEX "search_history_user_id_searched_at_idx" ON "search_history"("user_id", "searched_at" DESC);

-- CreateIndex
CREATE INDEX "search_history_query_idx" ON "search_history"("query");

-- CreateIndex
CREATE INDEX "reviews_movie_id_created_at_idx" ON "reviews"("movie_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "reviews_tv_series_id_created_at_idx" ON "reviews"("tv_series_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ratings_user_id_media_type_movie_id_key" ON "ratings"("user_id", "media_type", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "ratings_user_id_media_type_tv_series_id_key" ON "ratings"("user_id", "media_type", "tv_series_id");

-- CreateIndex
CREATE INDEX "analytics_events_event_type_created_at_idx" ON "analytics_events"("event_type", "created_at" DESC);

-- CreateIndex
CREATE INDEX "analytics_events_provider_id_created_at_idx" ON "analytics_events"("provider_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "analytics_events_user_id_created_at_idx" ON "analytics_events"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "admin_logs_admin_user_id_created_at_idx" ON "admin_logs"("admin_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "admin_logs_entity_type_created_at_idx" ON "admin_logs"("entity_type", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "application_settings_key_key" ON "application_settings"("key");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewer_profiles" ADD CONSTRAINT "viewer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movies" ADD CONSTRAINT "movies_original_language_code_fkey" FOREIGN KEY ("original_language_code") REFERENCES "languages"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movies" ADD CONSTRAINT "movies_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tv_series" ADD CONSTRAINT "tv_series_original_language_code_fkey" FOREIGN KEY ("original_language_code") REFERENCES "languages"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tv_series" ADD CONSTRAINT "tv_series_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tv_series_genres" ADD CONSTRAINT "tv_series_genres_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tv_series_genres" ADD CONSTRAINT "tv_series_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaming_sources" ADD CONSTRAINT "streaming_sources_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "streaming_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaming_sources" ADD CONSTRAINT "streaming_sources_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaming_sources" ADD CONSTRAINT "streaming_sources_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subtitles" ADD CONSTRAINT "subtitles_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subtitles" ADD CONSTRAINT "subtitles_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subtitles" ADD CONSTRAINT "subtitles_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "streaming_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favourites" ADD CONSTRAINT "favourites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favourites" ADD CONSTRAINT "favourites_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favourites" ADD CONSTRAINT "favourites_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_history" ADD CONSTRAINT "search_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_tv_series_id_fkey" FOREIGN KEY ("tv_series_id") REFERENCES "tv_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_logs" ADD CONSTRAINT "admin_logs_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

