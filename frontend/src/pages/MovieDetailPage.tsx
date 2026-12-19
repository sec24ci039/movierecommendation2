import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Calendar,
  Clock,
  Film,
  Heart,
  Play,
  Star,
  Tv,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { MediaCardDTO, StreamingSourceDTO, TmdbCreditPerson } from '@reelbay/shared';
import { MediaRow } from '../components/common/MediaRow';
import { WatchProvidersCard } from '../components/common/WatchProvidersCard';
import { ReelBayTrailerPlayer, type TrailerVideoItem } from '../components/player/ReelBayTrailerPlayer';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';

export interface MovieDetailData {
  id: string;
  tmdbId: number | null;
  title: string;
  tagline: string | null;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  rating: number;
  ratingCount: number;
  quality: string;
  language: { code: string; name: string } | null;
  country: { code: string; name: string } | null;
  trailerUrl: string | null;
  trailerKey?: string | null;
  trailers?: TrailerVideoItem[];
  genres: Array<{ id: string; name: string; slug: string }>;
  cast: TmdbCreditPerson[];
  crew: TmdbCreditPerson[];
  watchProviders?: Record<string, unknown>;
  recommendations: MediaCardDTO[];
  similar: MediaCardDTO[];
  streamingSources: StreamingSourceDTO[];
  reviews: Array<{
    id: string;
    content: string;
    isSpoiler: boolean;
    createdAt: string;
    user: { id: string; username: string; displayName: string };
  }>;
  isLocalCatalog: boolean;
}

export function MovieDetailPage() {
  const { id = '' } = useParams();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useUserMedia();

  const [showTrailer, setShowTrailer] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewScore, setReviewScore] = useState(9);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['movie-detail', id],
    queryFn: ({ signal }) => apiFetch<{ movie: MovieDetailData }>(`/catalog/movies/${id}`, { signal }),
    enabled: Boolean(id),
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      apiFetch('/catalog/reviews', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: 'MOVIE',
          targetId: data!.movie.id,
          content: reviewText,
          score: reviewScore,
        }),
      }),
    onSuccess: () => {
      setReviewText('');
      void queryClient.invalidateQueries({ queryKey: ['movie-detail', id] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 animate-pulse space-y-6">
        <div className="h-80 rounded-2xl bg-[#12151C]" />
        <div className="h-8 w-1/3 rounded bg-[#191D25]" />
      </div>
    );
  }

  if (isError || !data?.movie) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4">
        <Film className="mx-auto h-12 w-12 text-[#9CA3AF]" />
        <h1 className="font-display text-2xl font-bold">Movie Not Found</h1>
        <Link to="/movies" className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]">
          Browse Movies
        </Link>
      </div>
    );
  }

  const m = data.movie;
  const saved = isInWatchlist('MOVIE', m.id, m.tmdbId);
  const fav = isFavourite('MOVIE', m.id, m.tmdbId);

  return (
    <div className="pb-12">
      {/* Cinematic Backdrop Banner */}
      <div className="relative border-b border-[#29313D] bg-[#080A0F]">
        {m.backdropPath && (
          <img
            src={m.backdropPath}
            alt={m.title}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080A0F] via-[#080A0F]/80 to-[#080A0F]/60" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="w-44 sm:w-56 shrink-0 overflow-hidden rounded-2xl border border-[#29313D] bg-[#191D25] shadow-2xl">
              {m.posterPath ? (
                <img src={m.posterPath} alt={m.title} className="aspect-[2/3] w-full object-cover" />
              ) : (
                <div className="aspect-[2/3] flex items-center justify-center text-[#9CA3AF]">
                  <Film className="h-12 w-12" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-[#A3FF12] px-2.5 py-0.5 font-extrabold text-[#080A0F]">
                  {m.quality}
                </span>
                {m.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/genre/${g.slug}`}
                    className="rounded-full border border-[#29313D] bg-[#191D25] px-3 py-0.5 text-[#9CA3AF] hover:border-[#A3FF12] hover:text-white"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white">
                {m.title}
              </h1>
              {m.tagline && <p className="text-sm italic text-[#A3FF12]/90">{m.tagline}</p>}

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#9CA3AF]">
                <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {m.rating > 0 ? m.rating.toFixed(1) : 'NR'} ({m.ratingCount} votes)
                </span>
                {m.releaseDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {m.releaseDate}
                  </span>
                )}
                {m.runtime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {m.runtime} min
                  </span>
                )}
                {m.language && <span className="uppercase font-semibold">{m.language.name}</span>}
              </div>

              {m.overview && (
                <p className="max-w-3xl text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                  {m.overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={`/watch/movie/${m.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-6 py-3 text-sm font-bold text-[#080A0F] shadow-[0_0_25px_rgba(163,255,18,0.35)] hover:bg-[#b5ff42]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch Now
                  {m.streamingSources.length > 0 && (
                    <span className="rounded-full bg-[#080A0F]/15 px-2 py-0.5 text-xs">
                      {m.streamingSources.length} servers
                    </span>
                  )}
                </Link>

                {(m.trailerUrl || (m.trailers && m.trailers.length > 0)) && (
                  <button
                    type="button"
                    onClick={() => setShowTrailer((s) => !s)}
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
                      mediaType: 'MOVIE',
                      targetId: m.id,
                      movieId: m.isLocalCatalog ? m.id : undefined,
                      tmdbId: m.tmdbId,
                      titleSnapshot: m.title,
                      posterSnapshot: m.posterPath,
                    })
                  }
                  className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition-colors ${
                    saved
                      ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-[#A3FF12]'
                      : 'border-[#29313D] bg-[#191D25] text-white hover:border-[#A3FF12]'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'In Watchlist' : 'Watchlist'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void toggleFavourite({
                      mediaType: 'MOVIE',
                      targetId: m.id,
                      movieId: m.isLocalCatalog ? m.id : undefined,
                      tmdbId: m.tmdbId,
                      titleSnapshot: m.title,
                      posterSnapshot: m.posterPath,
                    })
                  }
                  aria-label="Toggle Favourite"
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
                    fav
                      ? 'border-pink-500 bg-pink-500/15 text-pink-400'
                      : 'border-[#29313D] bg-[#191D25] text-white hover:border-pink-500'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          {showTrailer && (m.trailers?.length || m.trailerUrl) && (
            <div className="mt-8 max-w-4xl">
              <ReelBayTrailerPlayer
                title={m.title}
                year={m.releaseDate?.slice(0, 4)}
                poster={m.backdropPath ?? m.posterPath}
                trailers={
                  m.trailers && m.trailers.length > 0
                    ? m.trailers
                    : m.trailerKey
                      ? [
                          {
                            id: m.trailerKey,
                            key: m.trailerKey,
                            name: 'Official Trailer',
                            type: 'Trailer',
                            official: true,
                            embedUrl: m.trailerUrl ?? '',
                          },
                        ]
                      : []
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Cast, Crew, Watch Providers, Reviews, Recommendations */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        <WatchProvidersCard watchProviders={m.watchProviders} />

        {m.cast.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-[#A3FF12]" /> Cast & Crew
            </h2>
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
              {m.cast.map((person) => (
                <Link
                  key={`${person.id}-${person.name}`}
                  to={`/person/${person.id}`}
                  className="group w-36 shrink-0 rounded-xl border border-[#29313D] bg-[#191D25] p-3 text-center hover:border-[#A3FF12]/60 transition-colors"
                >
                  <div className="mx-auto mb-2 h-16 w-16 overflow-hidden rounded-full bg-[#12151C] flex items-center justify-center text-sm font-bold text-[#A3FF12]">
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
                  placeholder="Share your thoughts on this film..."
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
                to rate and review this title.
              </p>
            )}

            <div className="space-y-3 pt-2">
              {m.reviews.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">No reviews yet. Be the first to review!</p>
              ) : (
                m.reviews.map((rev) => (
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

        <MediaRow title="Recommended Movies" items={m.recommendations} />
        <MediaRow title="Similar Titles" items={m.similar} />
      </div>
    </div>
  );
}
