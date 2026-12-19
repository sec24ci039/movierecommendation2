import { Bookmark, Film, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUserMedia } from '../hooks/useUserMedia';
import { useAuthStore } from '../stores/useAuthStore';

export function WatchlistPage() {
  const user = useAuthStore((s) => s.user);
  const { watchlistItems, toggleWatchlist, isLoadingWatchlist } = useUserMedia();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Bookmark className="h-6 w-6 text-[#A3FF12]" /> My Watchlist
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
            {user
              ? 'Synced to your ReelBay account across devices.'
              : 'Saved locally in your browser. Sign in to sync across devices.'}
          </p>
        </div>
      </div>

      {isLoadingWatchlist ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-[#191D25]" />
          ))}
        </div>
      ) : watchlistItems.length === 0 ? (
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] py-16 px-6 text-center space-y-3">
          <Film className="mx-auto h-10 w-10 text-[#9CA3AF]" />
          <h2 className="font-display text-lg font-bold text-white">Your Watchlist is Empty</h2>
          <p className="text-sm text-[#9CA3AF]">
            Browse movies and TV series and save titles you want to watch later.
          </p>
          <Link
            to="/movies"
            className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {watchlistItems.map((item) => {
            const targetId =
              item.movieId ??
              item.tvSeriesId ??
              (item.tmdbId ? `tmdb-${item.mediaType.toLowerCase()}-${item.tmdbId}` : item.id);
            const detailUrl = item.mediaType === 'TV' ? `/tv/${targetId}` : `/movie/${targetId}`;
            return (
              <div
                key={item.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-[#29313D] bg-[#191D25]"
              >
                <Link to={detailUrl} className="relative aspect-[2/3] bg-[#12151C]">
                  {item.posterSnapshot ? (
                    <img
                      src={item.posterSnapshot}
                      alt={item.titleSnapshot}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#9CA3AF]">
                      <Film className="h-8 w-8" />
                    </div>
                  )}
                </Link>
                <div className="flex items-center justify-between gap-2 p-3">
                  <Link
                    to={detailUrl}
                    className="truncate text-xs font-semibold text-white hover:text-[#A3FF12]"
                  >
                    {item.titleSnapshot}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${item.titleSnapshot}`}
                    onClick={() =>
                      void toggleWatchlist({
                        mediaType: item.mediaType,
                        targetId: item.movieId ?? item.tvSeriesId ?? item.id.replace(/^(MOVIE|TV):/, ''),
                        movieId: item.movieId ?? undefined,
                        tvSeriesId: item.tvSeriesId ?? undefined,
                        tmdbId: item.tmdbId,
                        titleSnapshot: item.titleSnapshot,
                        posterSnapshot: item.posterSnapshot,
                      })
                    }
                    className="text-[#9CA3AF] hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
