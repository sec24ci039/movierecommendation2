import { useQuery } from '@tanstack/react-query';
import { Bookmark, ChevronRight, Film, Heart, Home, Tv } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { StreamingSourceDTO } from '@reelbay/shared';
import { MediaRow } from '../components/common/MediaRow';
import { WatchProvidersCard } from '../components/common/WatchProvidersCard';
import { ReelBayPlayer } from '../components/player/ReelBayPlayer';
import { ReelBayTrailerPlayer } from '../components/player/ReelBayTrailerPlayer';
import { ServerSelector } from '../components/player/ServerSelector';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';
import type { MovieDetailData } from './MovieDetailPage';

export function WatchMoviePage() {
  const { id = '' } = useParams();
  const user = useAuthStore((s) => s.user);
  const guestPrefs = useGuestStore((s) => s.preferences);
  const {
    continueWatchingItems,
    isInWatchlist,
    isFavourite,
    toggleWatchlist,
    toggleFavourite,
    saveProgress,
  } = useUserMedia();

  const [sources, setSources] = useState<StreamingSourceDTO[]>([]);
  const [activeSource, setActiveSource] = useState<StreamingSourceDTO | null>(null);
  const [preservePos, setPreservePos] = useState<number | undefined>(undefined);
  const [isSwitching, setIsSwitching] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [playerMode, setPlayerMode] = useState<'stream' | 'trailer'>('stream');

  const lastSavedTimeRef = useRef<number>(0);
  const recordedHistoryRef = useRef<boolean>(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['movie-detail', id],
    queryFn: ({ signal }) => apiFetch<{ movie: MovieDetailData }>(`/catalog/movies/${id}`, { signal }),
    enabled: Boolean(id),
  });

  useEffect(() => {
    recordedHistoryRef.current = false;
    setPreservePos(undefined);
    setPlayerMode('stream');
  }, [id]);

  useEffect(() => {
    if (!data?.movie) return;
    setSources(data.movie.streamingSources);
    const primary =
      data.movie.streamingSources.find((s) => s.isPrimary) ??
      data.movie.streamingSources[0] ??
      null;
    setActiveSource(primary);
    const autoPreview = user?.autoPreviewTrailer ?? guestPrefs.autoPreviewTrailer;
    if (
      autoPreview &&
      data.movie.streamingSources.length === 0 &&
      (data.movie.trailers?.length ?? 0) > 0
    ) {
      setPlayerMode('trailer');
    }
  }, [data?.movie, user?.autoPreviewTrailer, guestPrefs.autoPreviewTrailer]);

  const savedProgress = useMemo(() => {
    if (!data?.movie) return 0;
    const match = continueWatchingItems.find(
      (cw) =>
        cw.mediaType === 'MOVIE' &&
        (cw.movieId === data.movie.id || (data.movie.tmdbId && cw.tmdbId === data.movie.tmdbId)),
    );
    return match?.positionSeconds ?? 0;
  }, [continueWatchingItems, data?.movie]);

  const handleSelectSource = (next: StreamingSourceDTO, currentPos?: number) => {
    setIsSwitching(true);
    if (currentPos !== undefined && next.supportsPositionSync) {
      setPreservePos(currentPos);
    }
    setActiveSource(next);
    window.setTimeout(() => setIsSwitching(false), 300);
  };

  const handleProgress = useCallback(
    (positionSeconds: number, durationSeconds: number) => {
      if (!data?.movie) return;
      if (!recordedHistoryRef.current && positionSeconds >= 2 && user) {
        recordedHistoryRef.current = true;
        void apiFetch('/user/history', {
          method: 'POST',
          body: JSON.stringify({
            mediaType: 'MOVIE',
            movieId: data.movie.isLocalCatalog ? data.movie.id : undefined,
            tmdbId: data.movie.tmdbId ?? undefined,
            titleSnapshot: data.movie.title,
            posterSnapshot: data.movie.posterPath,
          }),
        }).catch(() => undefined);
      }

      if (positionSeconds >= 1 && Math.abs(positionSeconds - lastSavedTimeRef.current) >= 2) {
        lastSavedTimeRef.current = positionSeconds;
        void saveProgress({
          mediaType: 'MOVIE',
          targetId: data.movie.id,
          movieId: data.movie.isLocalCatalog ? data.movie.id : undefined,
          tmdbId: data.movie.tmdbId,
          titleSnapshot: data.movie.title,
          posterSnapshot: data.movie.posterPath,
          positionSeconds,
          durationSeconds,
          lastProviderId: activeSource?.providerId,
        });
      }
    },
    [data?.movie, user, saveProgress, activeSource?.providerId],
  );

  const reportTelemetry = useCallback(
    async (source: StreamingSourceDTO, status: 'VERIFIED' | 'FAILED', errorMessage?: string) => {
      try {
        await apiFetch('/player/telemetry', {
          method: 'POST',
          body: JSON.stringify({ sourceId: source.id, status, errorMessage }),
        });
        setSources((prev) =>
          prev.map((s) =>
            s.id === source.id
              ? {
                  ...s,
                  verificationState:
                    s.sourceType === 'IFRAME' && status === 'VERIFIED' ? 'UNKNOWN' : status,
                  lastError: errorMessage ?? null,
                }
              : s,
          ),
        );
      } catch {
        // ignore telemetry errors
      }
    },
    [],
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 space-y-6 animate-pulse">
        <div className="aspect-video rounded-2xl bg-[#12151C]" />
      </div>
    );
  }

  if (isError || !data?.movie) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold">Unable to load movie player</h1>
        <Link to="/movies" className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]">
          Browse Movies
        </Link>
      </div>
    );
  }

  const m = data.movie;
  const saved = isInWatchlist('MOVIE', m.id, m.tmdbId);
  const fav = isFavourite('MOVIE', m.id, m.tmdbId);
  const trailers = m.trailers ?? [];
  const hasTrailer = trailers.length > 0;
  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${m.title}${m.releaseDate ? ` ${m.releaseDate.slice(0, 4)}` : ''} official trailer`,
  )}`;

  return (
    <div className={`transition-colors ${focusMode ? 'bg-black' : ''}`}>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Breadcrumb + Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <Link to="/" className="hover:text-[#A3FF12] inline-flex items-center gap-1">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link to="/movies" className="hover:text-[#A3FF12]">
              Movies
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link to={`/movie/${m.id}`} className="text-white hover:text-[#A3FF12] truncate">
              {m.title}
            </Link>
          </nav>

          <div className="inline-flex items-center rounded-full border border-[#29313D] bg-[#12151C] p-1 text-xs">
            <button
              type="button"
              onClick={() => setPlayerMode('stream')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                playerMode === 'stream'
                  ? 'bg-[#A3FF12] text-[#080A0F]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Full Stream ({sources.length})
            </button>
            <button
              type="button"
              onClick={() => setPlayerMode('trailer')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                playerMode === 'trailer'
                  ? 'bg-[#A3FF12] text-[#080A0F]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              Official Trailer {hasTrailer ? `(${trailers.length})` : ''}
            </button>
          </div>
        </div>

        {/* Video Player or Custom YouTube Trailer Player */}
        {playerMode === 'trailer' ? (
          <ReelBayTrailerPlayer
            title={m.title}
            year={m.releaseDate?.slice(0, 4)}
            poster={m.backdropPath ?? m.posterPath}
            trailers={trailers}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((f) => !f)}
          />
        ) : (
          <ReelBayPlayer
            title={m.title}
            poster={m.backdropPath ?? m.posterPath}
            sources={sources}
            activeSource={activeSource}
            onSelectSource={handleSelectSource}
            initialPositionSeconds={preservePos ?? savedProgress}
            onProgress={handleProgress}
            onSourceVerified={(src) => void reportTelemetry(src, 'VERIFIED')}
            onSourceFailed={(src, reason) => void reportTelemetry(src, 'FAILED', reason)}
            defaultPlaybackRate={user?.defaultPlaybackRate ?? guestPrefs.playbackRate}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((f) => !f)}
            hasTrailer={hasTrailer}
            onWatchTrailer={() => setPlayerMode('trailer')}
            youtubeSearchUrl={youtubeSearchUrl}
          />
        )}

        {/* Server Selector */}
        <ServerSelector
          sources={sources}
          activeSource={activeSource}
          isSwitching={isSwitching}
          onSelect={(srv) => handleSelectSource(srv)}
          primaryLanguage={m.language?.code}
        />

        {sources.length === 0 && <WatchProvidersCard watchProviders={m.watchProviders} />}

        {/* Title Info & Actions */}
        <div className="flex flex-col md:flex-row gap-6 rounded-2xl border border-[#29313D] bg-[#12151C] p-5">
          {m.posterPath && (
            <img
              src={m.posterPath}
              alt={m.title}
              className="hidden sm:block w-28 rounded-xl border border-[#29313D] object-cover aspect-[2/3]"
            />
          )}
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-white">{m.title}</h1>
                <p className="text-xs text-[#9CA3AF]">
                  {m.releaseDate} {m.runtime ? `• ${m.runtime} min` : ''} • {m.quality}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold ${
                    saved
                      ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-[#A3FF12]'
                      : 'border-[#29313D] bg-[#191D25] text-white'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'Saved' : 'Watchlist'}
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
                  className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                    fav
                      ? 'border-pink-500 bg-pink-500/15 text-pink-400'
                      : 'border-[#29313D] bg-[#191D25] text-white'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
            {m.overview && <p className="text-sm text-[#9CA3AF] leading-relaxed">{m.overview}</p>}
          </div>
        </div>

        <MediaRow title="You May Also Like" items={m.recommendations} />
      </div>
    </div>
  );
}
