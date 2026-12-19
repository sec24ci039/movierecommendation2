import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';
import { HeroCarousel } from '../components/common/HeroCarousel';
import { MediaRow } from '../components/common/MediaRow';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';

interface HomeFeedResponse {
  tmdb: {
    configured: boolean;
    attribution: string;
    message: string;
  };
  hero: MediaCardDTO[];
  trending: MediaCardDTO[];
  top10Movies: MediaCardDTO[];
  latestReleases: MediaCardDTO[];
  popularSeries: MediaCardDTO[];
  tamilCinema: MediaCardDTO[];
  hindiCinema: MediaCardDTO[];
  koreanDramas: MediaCardDTO[];
  anime: MediaCardDTO[];
  recommended: MediaCardDTO[];
}

export function HomePage() {
  const { continueWatchingItems, toggleWatchlist } = useUserMedia();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => apiFetch<HomeFeedResponse>('/catalog/home', { signal }),
  });

  return (
    <div className="space-y-10 pb-8">
      <HeroCarousel
        items={data?.hero ?? []}
        isLoading={isLoading}
        onToggleWatchlist={(item) => {
          void toggleWatchlist({
            mediaType: item.mediaType,
            targetId: item.id,
            movieId: item.mediaType === 'MOVIE' && item.isLocalCatalog ? item.id : undefined,
            tvSeriesId: item.mediaType === 'TV' && item.isLocalCatalog ? item.id : undefined,
            tmdbId: item.tmdbId,
            titleSnapshot: item.title,
            posterSnapshot: item.posterPath,
          });
        }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {data && !data.tmdb.configured && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#29313D] bg-[#12151C] px-4 py-3 text-xs sm:text-sm text-[#9CA3AF]">
            <AlertCircle className="h-4 w-4 text-[#A3FF12] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Local Catalog Active: </span>
              {data.tmdb.message}
            </div>
          </div>
        )}

        {isError && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            Could not load the catalog feed. Please confirm the backend API is running.
          </div>
        )}

        {/* Continue Watching */}
        {continueWatchingItems.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2.5">
              <span className="h-5 w-1 rounded-full bg-[#A3FF12]" />
              Continue Watching
            </h2>
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {continueWatchingItems.map((cw) => {
                const targetId = cw.movieId ?? cw.tvSeriesId ?? (cw.tmdbId ? `tmdb-${cw.mediaType.toLowerCase()}-${cw.tmdbId}` : '');
                const watchPath =
                  cw.mediaType === 'TV'
                    ? `/watch/tv/${targetId}/${cw.seasonNumber ?? 1}/${cw.episodeNumber ?? 1}`
                    : `/watch/movie/${targetId}`;
                const pct =
                  cw.durationSeconds > 0
                    ? Math.min(100, Math.round((cw.positionSeconds / cw.durationSeconds) * 100))
                    : 0;
                return (
                  <Link
                    key={cw.id}
                    to={watchPath}
                    className="group w-60 shrink-0 rounded-xl border border-[#29313D] bg-[#191D25] overflow-hidden hover:border-[#A3FF12]/60 transition-colors"
                  >
                    <div className="relative aspect-video bg-[#12151C]">
                      {cw.posterSnapshot && (
                        <img
                          src={cw.posterSnapshot}
                          alt={cw.titleSnapshot}
                          className="h-full w-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F] shadow-lg">
                          <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                        </span>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                        <div className="h-full bg-[#A3FF12]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="truncate text-xs font-bold text-white">{cw.titleSnapshot}</p>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {cw.mediaType === 'TV' && cw.seasonNumber && cw.episodeNumber
                          ? `S${cw.seasonNumber} E${cw.episodeNumber} • `
                          : ''}
                        {pct}% watched
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <MediaRow
          title="Trending Now"
          subtitle="What viewers are streaming across ReelBay today"
          items={data?.trending ?? []}
          viewAllTo="/trending"
          isLoading={isLoading}
        />

        <MediaRow
          title="Top 10 Movies"
          subtitle="Highest-ranked films by community & critic momentum"
          items={data?.top10Movies ?? []}
          viewAllTo="/top-rated"
          ranked
          isLoading={isLoading}
        />

        <MediaRow
          title="Latest Releases"
          items={data?.latestReleases ?? []}
          viewAllTo="/movies"
          isLoading={isLoading}
        />

        <MediaRow
          title="Tamil Cinema"
          subtitle="Curated Kollywood action, drama, and thriller highlights"
          items={data?.tamilCinema ?? []}
          viewAllTo="/language/ta"
          isLoading={isLoading}
        />

        <MediaRow
          title="Popular Series"
          items={data?.popularSeries ?? []}
          viewAllTo="/series"
          isLoading={isLoading}
        />

        <MediaRow
          title="Hindi Cinema"
          items={data?.hindiCinema ?? []}
          viewAllTo="/language/hi"
          isLoading={isLoading}
        />

        <MediaRow
          title="Korean Dramas"
          items={data?.koreanDramas ?? []}
          viewAllTo="/language/ko"
          isLoading={isLoading}
        />

        <MediaRow
          title="Anime"
          items={data?.anime ?? []}
          viewAllTo="/language/ja"
          isLoading={isLoading}
        />

        <MediaRow
          title="Recommended For You"
          items={data?.recommended ?? []}
          viewAllTo="/popular"
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
