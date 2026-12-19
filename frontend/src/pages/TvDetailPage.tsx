import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Calendar, Clock, Heart, Play, Star, Tv, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { MediaCardDTO, TmdbCreditPerson } from '@reelbay/shared';
import { MediaRow } from '../components/common/MediaRow';
import { WatchProvidersCard } from '../components/common/WatchProvidersCard';
import { ReelBayTrailerPlayer, type TrailerVideoItem } from '../components/player/ReelBayTrailerPlayer';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';

interface EpisodeDTO {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  overview: string | null;
  stillPath: string | null;
  runtime: number | null;
  airDate: string | null;
}

interface SeasonDTO {
  id: string;
  seasonNumber: number;
  name: string;
  overview: string | null;
  episodeCount: number;
  episodes: EpisodeDTO[];
}

interface TvDetailData {
  id: string;
  tmdbId: number | null;
  title: string;
  tagline: string | null;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  firstAirDate: string | null;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  episodeRuntime: number | null;
  rating: number;
  ratingCount: number;
  quality: string;
  trailerUrl: string | null;
  trailerKey?: string | null;
  trailers?: TrailerVideoItem[];
  genres: Array<{ id: string; name: string; slug: string }>;
  seasons: SeasonDTO[];
  cast: TmdbCreditPerson[];
  watchProviders?: Record<string, unknown>;
  recommendations: MediaCardDTO[];
  similar: MediaCardDTO[];
  reviews?: Array<{
    id: string;
    content: string;
    createdAt: string;
    user: { id: string; username: string; displayName: string };
  }>;
  isLocalCatalog: boolean;
}

export function TvDetailPage() {
  const { id = '' } = useParams();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useUserMedia();
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [showTrailer, setShowTrailer] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewScore, setReviewScore] = useState(9);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['tv-detail', id],
    queryFn: ({ signal }) => apiFetch<{ series: TvDetailData }>(`/catalog/tv/${id}`, { signal }),
    enabled: Boolean(id),
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      apiFetch('/catalog/reviews', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: 'TV',
          targetId: data!.series.id,
          content: reviewText,
          score: reviewScore,
        }),
      }),
    onSuccess: () => {
      setReviewText('');
      void queryClient.invalidateQueries({ queryKey: ['tv-detail', id] });
    },
  });

  useEffect(() => {
    const first = data?.series.seasons[0]?.seasonNumber;
    if (first) setSelectedSeason(first);
  }, [data?.series.id]);

  const seasonQuery = useQuery({
    queryKey: ['tv-season', id, selectedSeason],
    queryFn: ({ signal }) =>
      apiFetch<{ episodes: EpisodeDTO[] }>(`/catalog/tv/${id}/season/${selectedSeason}`, {
        signal,
      }),
    enabled: Boolean(id && data?.series),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 animate-pulse space-y-6">
        <div className="h-80 rounded-2xl bg-[#12151C]" />
      </div>
    );
  }

  if (isError || !data?.series) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4">
        <Tv className="mx-auto h-12 w-12 text-[#9CA3AF]" />
        <h1 className="font-display text-2xl font-bold">TV Series Not Found</h1>
        <Link to="/series" className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]">
          Browse Series
        </Link>
      </div>
    );
  }

  const s = data.series;
  const saved = isInWatchlist('TV', s.id, s.tmdbId);
  const fav = isFavourite('TV', s.id, s.tmdbId);
  const activeSeasonEpisodes =
    seasonQuery.data?.episodes ??
    s.seasons.find((sn) => sn.seasonNumber === selectedSeason)?.episodes ??
    [];

  return (
    <div className="pb-12">
      <div className="relative border-b border-[#29313D] bg-[#080A0F]">
        {s.backdropPath && (
          <img
            src={s.backdropPath}
            alt={s.title}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080A0F] via-[#080A0F]/80 to-[#080A0F]/60" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="w-44 sm:w-56 shrink-0 overflow-hidden rounded-2xl border border-[#29313D] bg-[#191D25] shadow-2xl">
              {s.posterPath ? (
                <img src={s.posterPath} alt={s.title} className="aspect-[2/3] w-full object-cover" />
              ) : (
                <div className="aspect-[2/3] flex items-center justify-center text-[#9CA3AF]">
                  <Tv className="h-12 w-12" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-[#A3FF12] px-2.5 py-0.5 font-extrabold text-[#080A0F]">
                  {s.numberOfSeasons} Seasons
                </span>
                {s.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/genre/${g.slug}`}
                    className="rounded-full border border-[#29313D] bg-[#191D25] px-3 py-0.5 text-[#9CA3AF] hover:border-[#A3FF12]"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white">
                {s.title}
              </h1>
              {s.tagline && <p className="text-sm italic text-[#A3FF12]/90">{s.tagline}</p>}

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#9CA3AF]">
                <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {s.rating > 0 ? s.rating.toFixed(1) : 'NR'}
                </span>
                {s.firstAirDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {s.firstAirDate}
                  </span>
                )}
                {s.episodeRuntime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {s.episodeRuntime} min / ep
                  </span>
                )}
              </div>

              {s.overview && (
                <p className="max-w-3xl text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                  {s.overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={`/watch/tv/${s.id}/${selectedSeason}/1`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-6 py-3 text-sm font-bold text-[#080A0F] shadow-[0_0_25px_rgba(163,255,18,0.35)] hover:bg-[#b5ff42]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch S{selectedSeason} E1
                </Link>

                {(s.trailerUrl || (s.trailers && s.trailers.length > 0)) && (
                  <button
                    type="button"
                    onClick={() => setShowTrailer((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#29313D] bg-[#191D25] px-5 py-3 text-sm font-semibold text-white hover:border-[#A3FF12]"
                  >
                    <Tv className="h-4 w-4 text-[#A3FF12]" />
                    {showTrailer ? 'Hide Trailer' : 'Watch Trailer'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void toggleWatchlist({
                      mediaType: 'TV',
                      targetId: s.id,
                      tvSeriesId: s.isLocalCatalog ? s.id : undefined,
                      tmdbId: s.tmdbId,
                      titleSnapshot: s.title,
                      posterSnapshot: s.posterPath,
                    })
                  }
                  className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold ${
                    saved
                      ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-[#A3FF12]'
                      : 'border-[#29313D] bg-[#191D25] text-white'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'In Watchlist' : 'Watchlist'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void toggleFavourite({
                      mediaType: 'TV',
                      targetId: s.id,
                      tvSeriesId: s.isLocalCatalog ? s.id : undefined,
                      tmdbId: s.tmdbId,
                      titleSnapshot: s.title,
                      posterSnapshot: s.posterPath,
                    })
                  }
                  aria-label="Toggle Favourite"
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full border ${
                    fav
                      ? 'border-pink-500 bg-pink-500/15 text-pink-400'
                      : 'border-[#29313D] bg-[#191D25] text-white'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          {showTrailer && (s.trailers?.length || s.trailerUrl) && (
            <div className="mt-8 max-w-4xl">
              <ReelBayTrailerPlayer
                title={s.title}
                year={s.firstAirDate?.slice(0, 4)}
                poster={s.backdropPath ?? s.posterPath}
                trailers={s.trailers ?? []}
              />
            </div>
          )}
        </div>
      </div>

      {/* Seasons & Episodes */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        <WatchProvidersCard watchProviders={s.watchProviders} />

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-white">Seasons & Episodes</h2>
            <div className="flex flex-wrap gap-2">
              {s.seasons.map((sn) => (
                <button
                  key={sn.seasonNumber}
                  type="button"
                  onClick={() => setSelectedSeason(sn.seasonNumber)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                    selectedSeason === sn.seasonNumber
                      ? 'bg-[#A3FF12] text-[#080A0F]'
                      : 'border border-[#29313D] bg-[#191D25] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Season {sn.seasonNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeSeasonEpisodes.map((ep) => (
              <Link
                key={ep.id}
                to={`/watch/tv/${s.id}/${ep.seasonNumber}/${ep.episodeNumber}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#29313D] bg-[#191D25] hover:border-[#A3FF12]/70 transition-colors"
              >
                <div className="relative aspect-video bg-[#12151C]">
                  {ep.stillPath || s.backdropPath ? (
                    <img
                      src={ep.stillPath ?? s.backdropPath ?? ''}
                      alt={ep.title}
                      className="h-full w-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                    />
                  ) : null}
                  <div className="absolute left-3 top-3 rounded-md bg-[#080A0F]/85 px-2 py-0.5 text-xs font-extrabold text-[#A3FF12] border border-[#A3FF12]/40">
                    S{ep.seasonNumber} E{ep.episodeNumber}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F]">
                      <Play className="h-5 w-5 fill-current translate-x-[1px]" />
                    </span>
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white group-hover:text-[#A3FF12] line-clamp-1">
                      {ep.episodeNumber}. {ep.title}
                    </h3>
                    {ep.runtime && (
                      <span className="text-[11px] text-[#9CA3AF] shrink-0">{ep.runtime}m</span>
                    )}
                  </div>
                  {ep.overview && (
                    <p className="text-xs text-[#9CA3AF] line-clamp-2">{ep.overview}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {s.cast.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-[#A3FF12]" /> Cast
            </h2>
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
              {s.cast.map((person) => (
                <Link
                  key={`${person.id}-${person.name}`}
                  to={`/person/${person.id}`}
                  className="group w-36 shrink-0 rounded-xl border border-[#29313D] bg-[#191D25] p-3 text-center hover:border-[#A3FF12]/60 transition-colors"
                >
                  <div className="mx-auto mb-2 h-14 w-14 overflow-hidden rounded-full bg-[#12151C] flex items-center justify-center text-xs font-bold text-[#A3FF12]">
                    {person.profilePath ? (
                      <img src={person.profilePath} alt={person.name} className="h-full w-full object-cover" />
                    ) : (
                      person.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <p className="truncate text-xs font-bold text-white group-hover:text-[#A3FF12]">{person.name}</p>
                  {person.character && (
                    <p className="truncate text-[11px] text-[#9CA3AF]">{person.character}</p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Community Reviews</h2>
          {user ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (reviewText.trim().length >= 2) reviewMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="flex items-center gap-3 text-xs">
                <label className="text-[#9CA3AF]">Your Rating:</label>
                <select
                  value={reviewScore}
                  onChange={(e) => setReviewScore(Number(e.target.value))}
                  className="rounded-lg border border-[#29313D] bg-[#191D25] px-2.5 py-1 text-white"
                >
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 10
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share your thoughts on this series..."
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-[#29313D] bg-[#191D25] p-3 text-sm text-white placeholder-[#9CA3AF] focus:border-[#A3FF12] focus:outline-none"
              />
              <button
                type="submit"
                disabled={reviewMutation.isPending}
                className="rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F] disabled:opacity-50"
              >
                {reviewMutation.isPending ? 'Posting...' : 'Post Review'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#9CA3AF]">
              <Link to="/login" className="text-[#A3FF12] font-semibold hover:underline">
                Sign in
              </Link>{' '}
              to rate and review this series.
            </p>
          )}

          <div className="space-y-3 pt-2">
            {(s.reviews ?? []).length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No reviews yet. Be the first to review!</p>
            ) : (
              (s.reviews ?? []).map((rev) => (
                <div key={rev.id} className="rounded-xl border border-[#29313D] bg-[#191D25] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{rev.user.displayName}</span>
                    <span className="text-[#9CA3AF]">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#9CA3AF]">{rev.content}</p>
                </div>
              ))
            )}
          </div>
        </section>

        <MediaRow title="Recommended Series" items={s.recommendations} />
      </div>
    </div>
  );
}
