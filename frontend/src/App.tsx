import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './layouts/AdminLayout';
import { MainLayout } from './layouts/MainLayout';
import { HomePage } from './pages/HomePage';
import { useAuthStore } from './stores/useAuthStore';

const CatalogBrowsePage = lazy(() =>
  import('./pages/CatalogBrowsePage').then((m) => ({ default: m.CatalogBrowsePage })),
);
const MovieDetailPage = lazy(() =>
  import('./pages/MovieDetailPage').then((m) => ({ default: m.MovieDetailPage })),
);
const TvDetailPage = lazy(() =>
  import('./pages/TvDetailPage').then((m) => ({ default: m.TvDetailPage })),
);
const PersonDetailPage = lazy(() =>
  import('./pages/PersonDetailPage').then((m) => ({ default: m.PersonDetailPage })),
);
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const WatchMoviePage = lazy(() =>
  import('./pages/WatchMoviePage').then((m) => ({ default: m.WatchMoviePage })),
);
const WatchTvPage = lazy(() =>
  import('./pages/WatchTvPage').then((m) => ({ default: m.WatchTvPage })),
);
const WatchlistPage = lazy(() =>
  import('./pages/WatchlistPage').then((m) => ({ default: m.WatchlistPage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const UserSettingsPage = lazy(() =>
  import('./pages/UserSettingsPage').then((m) => ({ default: m.UserSettingsPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

// Admin Lazy Pages
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })),
);
const AdminMoviesPage = lazy(() =>
  import('./pages/admin/AdminMoviesPage').then((m) => ({ default: m.AdminMoviesPage })),
);
const AdminSeriesPage = lazy(() =>
  import('./pages/admin/AdminSeriesPage').then((m) => ({ default: m.AdminSeriesPage })),
);
const AdminProvidersPage = lazy(() =>
  import('./pages/admin/AdminProvidersPage').then((m) => ({ default: m.AdminProvidersPage })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })),
);
const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })),
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#A3FF12]/25 border-t-[#A3FF12]" />
    </div>
  );
}

export function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/movies"
                element={<CatalogBrowsePage presetTitle="Movies" defaultType="MOVIE" />}
              />
              <Route
                path="/series"
                element={<CatalogBrowsePage presetTitle="TV Series" defaultType="TV" />}
              />
              <Route
                path="/trending"
                element={<CatalogBrowsePage presetTitle="Trending Now" defaultSort="trending" />}
              />
              <Route
                path="/popular"
                element={<CatalogBrowsePage presetTitle="Popular" defaultSort="popular" />}
              />
              <Route
                path="/top-rated"
                element={<CatalogBrowsePage presetTitle="Top Rated" defaultSort="top_rated" />}
              />
              <Route
                path="/upcoming"
                element={<CatalogBrowsePage presetTitle="Upcoming & New Releases" defaultSort="latest" />}
              />
              <Route path="/search" element={<CatalogBrowsePage />} />
              <Route path="/genre/:id" element={<CatalogBrowsePage />} />
              <Route path="/country/:code" element={<CatalogBrowsePage />} />
              <Route path="/language/:code" element={<CatalogBrowsePage />} />
              <Route path="/movie/:id" element={<MovieDetailPage />} />
              <Route path="/tv/:id" element={<TvDetailPage />} />
              <Route path="/person/:id" element={<PersonDetailPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/watch/movie/:id" element={<WatchMoviePage />} />
              <Route path="/watch/tv/:id/:season/:episode" element={<WatchTvPage />} />
              <Route path="/watchlist" element={<WatchlistPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/settings" element={<UserSettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="movies" element={<AdminMoviesPage />} />
              <Route path="series" element={<AdminSeriesPage />} />
              <Route path="providers" element={<AdminProvidersPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
