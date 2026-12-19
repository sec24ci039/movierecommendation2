-- Enable Row Level Security on all ReelBay public tables so Supabase Data API
-- (anon / authenticated roles) cannot access application tables directly.
-- The ReelBay Express backend connects via DATABASE_URL (postgres role) and enforces RBAC.

ALTER TABLE public."roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."genres" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."languages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."countries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."movies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."movie_genres" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tv_series" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tv_series_genres" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."seasons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."episodes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."streaming_providers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."streaming_sources" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."subtitles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."watch_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."watch_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."watchlists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."favourites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."search_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ratings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."admin_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."application_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."viewer_profiles" ENABLE ROW LEVEL SECURITY;
