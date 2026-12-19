import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Film, Home, Play, Tv } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { StreamingSourceDTO } from '@reelbay/shared';
import { ReelBayPlayer } from '../components/player/ReelBayPlayer';
import { ReelBayTrailerPlayer, type TrailerVideoItem } from '../components/player/ReelBayTrailerPlayer';
import { ServerSelector } from '../components/player/ServerSelector';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

interface WatchTvSeasonResponse {
  series: {
    id: string;
    tmdbId: number | null;
    title: string;
    posterPath: string | null;
    backdropPath: string | null;
    overview: string | null;
    language?: { code: string; name: string } | null;
    trailers?: TrailerVideoItem[];
    seasons: Array<{ seasonNumber: number; name: string; episodeCount: number }>;
    isLocalCatalog: boolean;
  };
  season: {
    id: string;
    seasonNumber: number;
    name: string;
  };
  episodes: Array<{
    id: string;
    seasonNumber: number;
    episodeNumber: number;
    title: string;
    overview: string | null;
    stillPath: string | null;
    runtime: number | null;
  }>;
  currentEpisode: {
    id: string;
    seasonNumber: number;
    episodeNumber: number;
    title: string;
    overview: string | null;
    stillPath: string | null;
    runtime: number | null;
    introStartSeconds?: number | null;
    introEndSeconds?: number | null;
  } | null;
  streamingSources: StreamingSourceDTO[];
}

export function WatchTvPage() {
  const { id = '', season = '1', episode = '1' } = useParams();
  const navigate = useNavigate();
  const seasonNum = Math.max(1, Number(season));
  const episodeNum = Math.max(1, Number(episode));

  const user = useAuthStore((s) => s.user);
  const guestPrefs = useGuestStore((s) => s.preferences);
  const { continueWatchingItems, saveProgress } = useUserMedia();

  const [sources, setSources] = useState<StreamingSourceDTO[]>([]);
  const [activeSource, setActiveSource] = useState<StreamingSourceDTO | null>(null);
  const [preservePos, setPreservePos] = useState<number | undefined>(undefined);
  const [isSwitching, setIsSwitching] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [playerMode, setPlayerMode] = useState<'stream' | 'trailer'>('stream');

  const lastSavedRef = useRef(0);
  const recordedHistoryRef = useRef(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['watch-tv', id, seasonNum, episodeNum],
    queryFn: ({ signal }) =>
      apiFetch<WatchTvSeasonResponse>(
        `/catalog/tv/${id}/season/${seasonNum}?episode=${episodeNum}`,
        { signal },
      ),
    enabled: Boolean(id),
  });

  useEffect(() => {
    recordedHistoryRef.current = false;
    setPreservePos(undefined);
    lastSavedRef.current = 0;
  }, [id, seasonNum, episodeNum]);

  useEffect(() => {
    if (!data) return;
    setSources(data.streamingSources);
    const primary =
      data.streamingSources.find((s) => s.isPrimary) ?? data.streamingSources[0] ?? null;
    setActiveSource(primary);
    const autoPreview = user?.autoPreviewTrailer ?? guestPrefs.autoPreviewTrailer;
    if (
      autoPreview &&
      data.streamingSources.length === 0 &&
      (data.series.trailers?.length ?? 0) > 0
    ) {
      setPlayerMode('trailer');
    }
  }, [data, user?.autoPreviewTrailer, guestPrefs.autoPreviewTrailer]);

  const savedProgress = useMemo(() => {
    if (!data?.currentEpisode) return 0;
    const match = continueWatchingItems.find(
      (cw) =>
        cw.mediaType === 'TV' &&
        (cw.episodeId === data.currentEpisode?.id ||
          (cw.seasonNumber === seasonNum && cw.episodeNumber === episodeNum)),
    );
    return match?.positionSeconds ?? 0;
  }, [continueWatchingItems, data?.currentEpisode, seasonNum, episodeNum]);

  const currentIdx = useMemo(() => {
    if (!data?.episodes || !data.currentEpisode) return -1;
    return data.episodes.findIndex((e) => e.episodeNumber === data.currentEpisode?.episodeNumber);
  }, [data?.episodes, data?.currentEpisode]);

  const prevEpisode = currentIdx > 0 ? data?.episodes[currentIdx - 1] : null;
  const nextEpisode =
    currentIdx >= 0 && data?.episodes && currentIdx < data.episodes.length - 1
      ? data.episodes[currentIdx + 1]
      : null;

  const goToEpisode = (sNum: number, epNum: number) => {
    navigate(`/watch/tv/${id}/${sNum}/${epNum}`);
  };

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
      if (!data?.series || !data.currentEpisode) return;
      if (!recordedHistoryRef.current && positionSeconds >= 2 && user) {
        recordedHistoryRef.current = true;
        void apiFetch('/user/history', {
          method: 'POST',
          body: JSON.stringify({
            mediaType: 'TV',
            tvSeriesId: data.series.isLocalCatalog ? data.series.id : undefined,
            tmdbId: data.series.tmdbId ?? undefined,
            titleSnapshot: `${data.series.title} (S${seasonNum} E${episodeNum})`,
            posterSnapshot: data.series.posterPath,
          }),
        }).catch(() => undefined);
      }

      if (positionSeconds >= 1 && Math.abs(positionSeconds - lastSavedRef.current) >= 2) {
        lastSavedRef.current = positionSeconds;
        void saveProgress({
          mediaType: 'TV',
          targetId: data.series.id,
          tvSeriesId: data.series.isLocalCatalog ? data.series.id : undefined,
          episodeId: data.series.isLocalCatalog ? data.currentEpisode.id : undefined,
          tmdbId: data.series.tmdbId,
          seasonNumber: seasonNum,
          episodeNumber: episodeNum,
          titleSnapshot: data.series.title,
          posterSnapshot: data.currentEpisode.stillPath ?? data.series.posterPath,
          positionSeconds,
          durationSeconds,
          lastProviderId: activeSource?.providerId,
        });
      }
    },
    [data, seasonNum, episodeNum, user, saveProgress, activeSource?.providerId],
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
                }
              : s,
          ),
        );
      } catch {
        // ignore
      }
    },
    [],
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 animate-pulse">
        <div className="aspect-video rounded-2xl bg-[#12151C]" />
      </div>
    );
  }

  if (isError || !data?.series) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold">Episode Not Found</h1>
        <Link to="/series" className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]">
          Browse Series
        </Link>
      </div>
    );
  }

  const ep = data.currentEpisode;
  const trailers = data.series.trailers ?? [];
  const hasTrailer = trailers.length > 0;
  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${data.series.title} official trailer`,
  )}`;

  return (
    <div className={focusMode ? 'bg-black' : ''}>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        {/* Top Bar: Breadcrumb + Mode Switcher + Inline Season/Episode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <Link to="/" className="hover:text-[#A3FF12] inline-flex items-center gap-1">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link to={`/tv/${data.series.id}`} className="text-white hover:text-[#A3FF12] truncate">
              {data.series.title}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-[#A3FF12] font-semibold">
              S{seasonNum} E{episodeNum}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-[#29313D] bg-[#12151C] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPlayerMode('stream')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors ${
                  playerMode === 'stream'
                    ? 'bg-[#A3FF12] text-[#080A0F]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Film className="h-3 w-3" />
                Stream ({sources.length})
              </button>
              <button
                type="button"
                onClick={() => setPlayerMode('trailer')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors ${
                  playerMode === 'trailer'
                    ? 'bg-[#A3FF12] text-[#080A0F]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Tv className="h-3 w-3" />
                Trailer {hasTrailer ? `(${trailers.length})` : ''}
              </button>
            </div>

            <button
              type="button"
              disabled={!prevEpisode}
              onClick={() => prevEpisode && goToEpisode(seasonNum, prevEpisode.episodeNumber)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#29313D] bg-[#12151C] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 hover:border-[#A3FF12]"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>

            <select
              aria-label="Select season"
              value={seasonNum}
              onChange={(e) => goToEpisode(Number(e.target.value), 1)}
              className="h-8 rounded-xl border border-[#29313D] bg-[#191D25] px-2.5 text-xs font-semibold text-white"
            >
              {data.series.seasons.map((sn) => (
                <option key={sn.seasonNumber} value={sn.seasonNumber}>
                  Season {sn.seasonNumber}
                </option>
              ))}
            </select>

            <select
              aria-label="Select episode"
              value={episodeNum}
              onChange={(e) => goToEpisode(seasonNum, Number(e.target.value))}
              className="h-8 max-w-[200px] rounded-xl border border-[#29313D] bg-[#191D25] px-2.5 text-xs font-semibold text-white"
            >
              {data.episodes.map((eItem) => (
                <option key={eItem.id} value={eItem.episodeNumber}>
                  E{eItem.episodeNumber} • {eItem.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!nextEpisode}
              onClick={() => nextEpisode && goToEpisode(seasonNum, nextEpisode.episodeNumber)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#29313D] bg-[#12151C] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 hover:border-[#A3FF12]"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Player or Trailer Player */}
        {playerMode === 'trailer' ? (
          <ReelBayTrailerPlayer
            title={data.series.title}
            poster={data.series.backdropPath ?? data.series.posterPath}
            trailers={trailers}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((f) => !f)}
          />
        ) : (
          <ReelBayPlayer
            title={`${data.series.title} — S${seasonNum} E${episodeNum}${ep ? `: ${ep.title}` : ''}`}
            poster={ep?.stillPath ?? data.series.backdropPath ?? data.series.posterPath}
            sources={sources}
            activeSource={activeSource}
            onSelectSource={handleSelectSource}
            initialPositionSeconds={preservePos ?? savedProgress}
            onProgress={handleProgress}
            onSourceVerified={(src) => void reportTelemetry(src, 'VERIFIED')}
            onSourceFailed={(src, reason) => void reportTelemetry(src, 'FAILED', reason)}
            hasNextEpisode={Boolean(nextEpisode)}
            nextEpisodeLabel={
              nextEpisode ? `S${seasonNum} E${nextEpisode.episodeNumber} — ${nextEpisode.title}` : undefined
            }
            onNextEpisode={() => nextEpisode && goToEpisode(seasonNum, nextEpisode.episodeNumber)}
            autoplayNext={user?.autoplayNext ?? guestPrefs.autoplayNext}
            defaultPlaybackRate={user?.defaultPlaybackRate ?? guestPrefs.playbackRate}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((f) => !f)}
            hasTrailer={hasTrailer}
            onWatchTrailer={() => setPlayerMode('trailer')}
            youtubeSearchUrl={youtubeSearchUrl}
            introStartSeconds={ep?.introStartSeconds ?? null}
            introEndSeconds={ep?.introEndSeconds ?? null}
          />
        )}

        {/* Server Selector */}
        <ServerSelector
          sources={sources}
          activeSource={activeSource}
          isSwitching={isSwitching}
          onSelect={(srv) => handleSelectSource(srv)}
          primaryLanguage={data.series.language?.code}
        />

        {/* Episodes Grid for Current Season */}
        <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-white">
              Season {seasonNum} Episodes
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {data.series.seasons.map((sn) => (
                <button
                  key={sn.seasonNumber}
                  type="button"
                  onClick={() => goToEpisode(sn.seasonNumber, 1)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    sn.seasonNumber === seasonNum
                      ? 'bg-[#A3FF12] text-[#080A0F]'
                      : 'bg-[#191D25] text-[#9CA3AF] border border-[#29313D]'
                  }`}
                >
                  S{sn.seasonNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.episodes.map((eItem) => {
              const active = eItem.episodeNumber === episodeNum;
              return (
                <button
                  key={eItem.id}
                  type="button"
                  onClick={() => goToEpisode(seasonNum, eItem.episodeNumber)}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#A3FF12] bg-[#A3FF12]/10'
                      : 'border-[#29313D] bg-[#191D25] hover:border-white/30'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#12151C] text-xs font-extrabold text-[#A3FF12] border border-[#29313D]">
                    {active ? <Play className="h-4 w-4 fill-current" /> : `E${eItem.episodeNumber}`}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{eItem.title}</p>
                    {eItem.overview && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-[#9CA3AF]">
                        {eItem.overview}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
