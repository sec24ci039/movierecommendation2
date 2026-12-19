import Hls from 'hls.js';
import {
  AlertTriangle,
  Captions,
  FastForward,
  Maximize,
  Minimize,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Rewind,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StreamingSourceDTO } from '@reelbay/shared';

interface ReelBayPlayerProps {
  title: string;
  poster?: string | null;
  sources: StreamingSourceDTO[];
  activeSource: StreamingSourceDTO | null;
  onSelectSource: (source: StreamingSourceDTO, preservePositionSeconds?: number) => void;
  initialPositionSeconds?: number;
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
  onSourceVerified?: (source: StreamingSourceDTO) => void;
  onSourceFailed?: (source: StreamingSourceDTO, reason: string) => void;
  hasNextEpisode?: boolean;
  nextEpisodeLabel?: string;
  onNextEpisode?: () => void;
  autoplayNext?: boolean;
  defaultPlaybackRate?: number;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  hasTrailer?: boolean;
  onWatchTrailer?: () => void;
  youtubeSearchUrl?: string;
  introStartSeconds?: number | null;
  introEndSeconds?: number | null;
}

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function ReelBayPlayer({
  title,
  poster,
  sources,
  activeSource,
  onSelectSource,
  initialPositionSeconds = 0,
  onProgress,
  onSourceVerified,
  onSourceFailed,
  hasNextEpisode = false,
  nextEpisodeLabel,
  onNextEpisode,
  autoplayNext = true,
  defaultPlaybackRate = 1,
  focusMode = false,
  onToggleFocusMode,
  hasTrailer = false,
  onWatchTrailer,
  youtubeSearchUrl,
  introStartSeconds = null,
  introEndSeconds = null,
}: ReelBayPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideControlsTimer = useRef<number | null>(null);
  const pendingResumeRef = useRef<number>(initialPositionSeconds);
  const verifiedSourceIdsRef = useRef<Set<string>>(new Set());
  const failedSourceIdsRef = useRef<Set<string>>(new Set());
  const onSourceFailedRef = useRef(onSourceFailed);
  onSourceFailedRef.current = onSourceFailed;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(defaultPlaybackRate);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSubtitleId, setActiveSubtitleId] = useState<string>('off');
  const [qualityLevels, setQualityLevels] = useState<Array<{ index: number; label: string }>>([]);
  const [activeQualityIndex, setActiveQualityIndex] = useState<number>(-1);
  const [audioTracks, setAudioTracks] = useState<Array<{ id: number; name: string }>>([]);
  const [activeAudioTrack, setActiveAudioTrack] = useState<number>(0);
  const [showSettingsMenu, setShowSettingsMenu] = useState<'none' | 'settings' | 'subtitles'>('none');
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [touchFeedback, setTouchFeedback] = useState<'rewind' | 'forward' | null>(null);
  const [subSize, setSubSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [subStyle, setSubStyle] = useState<'boxed' | 'outline'>('boxed');
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' }>({ time: 0, side: 'left' });

  const isIframe = activeSource?.sourceType === 'IFRAME';

  useEffect(() => {
    pendingResumeRef.current = initialPositionSeconds;
    const video = videoRef.current;
    if (
      video &&
      !isIframe &&
      initialPositionSeconds > 1 &&
      video.readyState >= 1 &&
      video.currentTime < 1 &&
      initialPositionSeconds < (video.duration || Infinity)
    ) {
      video.currentTime = initialPositionSeconds;
      setCurrentTime(initialPositionSeconds);
      pendingResumeRef.current = 0;
    }
  }, [initialPositionSeconds, isIframe]);

  const scheduleControlsHide = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimer.current) {
      window.clearTimeout(hideControlsTimer.current);
    }
    hideControlsTimer.current = window.setTimeout(() => {
      if (isPlaying && showSettingsMenu === 'none') {
        setControlsVisible(false);
      }
    }, 3000);
  }, [isPlaying, showSettingsMenu]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // ignore fullscreen denial
    }
  }, []);

  const togglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || isIframe) return;
    if (video.paused || video.ended) {
      try {
        await video.play();
      } catch {
        // autoplay policy or invalid source
      }
    } else {
      video.pause();
    }
  }, [isIframe]);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video || isIframe) return;
      const next = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
      video.currentTime = next;
      setCurrentTime(next);
    },
    [isIframe],
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video || isIframe) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }, [isIframe]);

  const activeSourceId = activeSource?.id;
  const activeSourceType = activeSource?.sourceType;
  const activeSourceUrl = activeSource?.mediaUrl;

  // Attach direct media or HLS.js
  useEffect(() => {
    setErrorMessage(null);
    setNextCountdown(null);
    setQualityLevels([]);
    setActiveQualityIndex(-1);
    setAudioTracks([]);

    if (!activeSourceId || !activeSourceUrl || activeSourceType === 'IFRAME') {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    setIsBuffering(true);
    const defaultSub = activeSource?.subtitles.find((s) => s.isDefault);
    setActiveSubtitleId(defaultSub ? defaultSub.id : 'off');

    if (activeSourceType === 'HLS' && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsRef.current = hls;
      hls.loadSource(activeSourceUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        setIsBuffering(false);
        const levels = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setQualityLevels(levels);
        if (hls.audioTracks && hls.audioTracks.length > 1) {
          setAudioTracks(
            hls.audioTracks.map((t, idx) => ({
              id: idx,
              name: t.name || t.lang || `Audio ${idx + 1}`,
            })),
          );
        }
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal && activeSource) {
          const reason = `HLS fatal error (${data.type}: ${data.details})`;
          setErrorMessage(reason);
          setIsBuffering(false);
          if (!failedSourceIdsRef.current.has(activeSource.id)) {
            failedSourceIdsRef.current.add(activeSource.id);
            onSourceFailedRef.current?.(activeSource, reason);
          }
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    video.src = activeSourceUrl;
    video.load();
    return undefined;
  }, [activeSourceId, activeSourceType, activeSourceUrl, retryToken]);

  // Apply subtitle visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = Array.from(video.textTracks);
    tracks.forEach((track, idx) => {
      const sub = activeSource?.subtitles[idx];
      track.mode = sub && sub.id === activeSubtitleId ? 'showing' : 'hidden';
    });
  }, [activeSubtitleId, activeSource]);

  // Apply playback rate
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        if (!isIframe) {
          e.preventDefault();
          void togglePlay();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        if (!isIframe) {
          e.preventDefault();
          toggleMute();
        }
      } else if (e.key === 'ArrowLeft') {
        if (!isIframe) {
          e.preventDefault();
          seekBy(-10);
        }
      } else if (e.key === 'ArrowRight') {
        if (!isIframe) {
          e.preventDefault();
          seekBy(10);
        }
      } else if (e.key === 'ArrowUp') {
        if (!isIframe && videoRef.current) {
          e.preventDefault();
          const next = Math.min(1, Number((videoRef.current.volume + 0.1).toFixed(2)));
          videoRef.current.volume = next;
          videoRef.current.muted = false;
          setVolume(next);
          setIsMuted(false);
        }
      } else if (e.key === 'ArrowDown') {
        if (!isIframe && videoRef.current) {
          e.preventDefault();
          const next = Math.max(0, Number((videoRef.current.volume - 0.1).toFixed(2)));
          videoRef.current.volume = next;
          setVolume(next);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isIframe, seekBy, toggleFullscreen, toggleMute, togglePlay]);

  // Next episode countdown
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      onNextEpisode?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setNextCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [nextCountdown, onNextEpisode]);

  const fallbackDirectSources = useMemo(() => {
    if (!activeSource) return [];
    return sources.filter(
      (s) => s.id !== activeSource.id && s.sourceType !== 'IFRAME' && s.verificationState !== 'FAILED',
    );
  }, [sources, activeSource]);

  const handleVideoError = () => {
    if (!activeSource) return;
    setIsBuffering(false);
    setIsPlaying(false);
    const reason = `Failed to load media stream from ${activeSource.providerName}`;
    setErrorMessage(reason);
    if (!failedSourceIdsRef.current.has(activeSource.id)) {
      failedSourceIdsRef.current.add(activeSource.id);
      onSourceFailedRef.current?.(activeSource, reason);
    }
  };

  const handlePiP = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch {
      // ignore
    }
  };

  if (!activeSource) {
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#29313D] bg-[#12151C] flex flex-col items-center justify-center p-6 text-center">
        {poster && (
          <img
            src={poster}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover opacity-20 blur-sm"
          />
        )}
        <div className="relative z-10 max-w-md space-y-3">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#A3FF12]" />
          <h3 className="font-display text-lg font-bold text-white">No Streaming Sources Configured</h3>
          <p className="text-sm text-[#9CA3AF]">
            This title has TMDB/catalog metadata, but no authorized media source is currently attached.
            Administrators can configure playback streams in <span className="text-white font-semibold">/admin/providers</span>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {hasTrailer && onWatchTrailer && (
              <button
                type="button"
                onClick={onWatchTrailer}
                className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-5 py-2.5 text-xs font-bold text-[#080A0F] shadow-[0_0_24px_rgba(163,255,18,0.35)] hover:bg-[#b5ff42]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Watch Official Trailer
              </button>
            )}
            {youtubeSearchUrl && !hasTrailer && (
              <a
                href={youtubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-5 py-2.5 text-xs font-bold text-[#080A0F] hover:bg-[#b5ff42]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Search Trailer on YouTube
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleControlsHide}
      onTouchStart={scheduleControlsHide}
      className={`group relative aspect-video w-full overflow-hidden rounded-2xl border border-[#29313D] bg-black shadow-2xl ${
        focusMode ? 'ring-2 ring-[#A3FF12]/40' : ''
      }`}
    >
      {isIframe ? (
        <div className="relative h-full w-full">
          <iframe
            key={activeSource.id}
            src={activeSource.mediaUrl}
            title={`${title} — ${activeSource.providerName}`}
            className="h-full w-full border-0"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          />
          {/* Minimal authorized iframe container bar — no fake playback controls */}
          <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
            <span className="rounded-lg bg-black/75 px-2.5 py-1 text-xs font-semibold text-[#9CA3AF] border border-[#29313D] backdrop-blur-sm">
              External Embed • {activeSource.providerName}
            </span>
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title="Toggle Focus Mode"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 text-white border border-[#29313D] hover:border-[#A3FF12]"
              >
                <Moon className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="Fullscreen"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 text-white border border-[#29313D] hover:border-[#A3FF12]"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
          </div>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            poster={poster ?? undefined}
            playsInline
            crossOrigin="anonymous"
            data-sub-size={subSize}
            data-sub-style={subStyle}
            onClick={() => void togglePlay()}
            onTouchEnd={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const touch = e.changedTouches[0];
              if (!touch || rect.width <= 0) return;
              const relX = (touch.clientX - rect.left) / rect.width;
              const side = relX < 0.4 ? 'left' : relX > 0.6 ? 'right' : null;
              if (!side) return;
              const now = Date.now();
              if (now - lastTapRef.current.time < 320 && lastTapRef.current.side === side) {
                e.preventDefault();
                seekBy(side === 'left' ? -10 : 10);
                setTouchFeedback(side === 'left' ? 'rewind' : 'forward');
                window.setTimeout(() => setTouchFeedback(null), 650);
                lastTapRef.current = { time: 0, side };
              } else {
                lastTapRef.current = { time: now, side };
              }
            }}
            onLoadStart={() => setIsBuffering(true)}
            onWaiting={() => setIsBuffering(true)}
            onLoadedMetadata={() => {
              const video = videoRef.current;
              if (!video) return;
              setDuration(video.duration || 0);
              if (pendingResumeRef.current > 1 && pendingResumeRef.current < (video.duration || Infinity)) {
                video.currentTime = pendingResumeRef.current;
                setCurrentTime(pendingResumeRef.current);
              }
              pendingResumeRef.current = 0;
            }}
            onCanPlay={() => {
              setIsBuffering(false);
              if (activeSource && !verifiedSourceIdsRef.current.has(activeSource.id)) {
                verifiedSourceIdsRef.current.add(activeSource.id);
                onSourceVerified?.(activeSource);
              }
            }}
            onPlay={() => {
              setIsPlaying(true);
              setNextCountdown(null);
            }}
            onPause={() => {
              setIsPlaying(false);
              const video = videoRef.current;
              if (video && video.currentTime > 0) {
                onProgress?.(Math.floor(video.currentTime), Math.floor(video.duration || 0));
              }
            }}
            onTimeUpdate={() => {
              const video = videoRef.current;
              if (!video) return;
              setCurrentTime(video.currentTime);
              if (video.buffered.length > 0) {
                setBufferedEnd(video.buffered.end(video.buffered.length - 1));
              }
              onProgress?.(Math.floor(video.currentTime), Math.floor(video.duration || 0));
            }}
            onEnded={() => {
              setIsPlaying(false);
              if (hasNextEpisode && autoplayNext) {
                setNextCountdown(5);
              }
            }}
            onError={handleVideoError}
            className="h-full w-full bg-black object-contain cursor-pointer"
          >
            {activeSource.subtitles.map((sub) => (
              <track
                key={sub.id}
                kind="subtitles"
                src={sub.url}
                srcLang={sub.languageCode}
                label={sub.label}
                default={sub.isDefault}
              />
            ))}
          </video>

          {/* Top overlay bar */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 to-transparent px-3 py-2.5 sm:px-4 sm:py-3 transition-opacity duration-300 ${
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2">
              <span className="shrink-0 rounded-md bg-[#A3FF12] px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-[#080A0F]">
                {activeSource.quality}
              </span>
              <span className="min-w-0 truncate text-xs sm:text-sm font-semibold text-white">
                {title} • {activeSource.providerName}
              </span>
            </div>
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                className="pointer-events-auto shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1 text-xs font-medium text-white border border-[#29313D] hover:border-[#A3FF12]"
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{focusMode ? 'Exit Focus' : 'Focus'}</span>
              </button>
            )}
          </div>

          {/* Center play / loading / error */}
          {isBuffering && !errorMessage && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#A3FF12]/25 border-t-[#A3FF12]" />
            </div>
          )}

          {!isPlaying && !isBuffering && !errorMessage && nextCountdown === null && (
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label="Play video"
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 transition hover:bg-black/35"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F] shadow-[0_0_32px_rgba(163,255,18,0.55)] transition-transform hover:scale-105">
                <Play className="h-7 w-7 fill-current translate-x-[2px]" />
              </span>
            </button>
          )}

          {/* Playback Error Overlay + Recovery */}
          {errorMessage && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#080A0F]/92 p-6 text-center">
              <AlertTriangle className="h-10 w-10 text-red-400 mb-3" />
              <h4 className="font-display text-base sm:text-lg font-bold text-white">
                Playback Interrupted
              </h4>
              <p className="mt-1 max-w-md text-xs sm:text-sm text-[#9CA3AF]">{errorMessage}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    if (activeSource) failedSourceIdsRef.current.delete(activeSource.id);
                    setRetryToken((t) => t + 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#191D25] px-4 py-2 text-xs font-semibold text-white border border-[#29313D] hover:border-[#A3FF12]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Server
                </button>
                {fallbackDirectSources[0] && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSource(fallbackDirectSources[0], Math.floor(currentTime))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#A3FF12] px-4 py-2 text-xs font-bold text-[#080A0F] hover:bg-[#b5ff42]"
                  >
                    Switch to {fallbackDirectSources[0].providerName}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Next Episode Countdown Overlay */}
          {nextCountdown !== null && hasNextEpisode && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/80 p-6 text-center backdrop-blur-sm">
              <p className="text-xs uppercase tracking-wider text-[#A3FF12] font-bold">Up Next</p>
              <h4 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
                {nextEpisodeLabel || 'Next Episode'}
              </h4>
              <p className="mt-1 text-sm text-[#9CA3AF]">
                Starting automatically in {nextCountdown}s
              </p>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setNextCountdown(null)}
                  className="rounded-full bg-[#191D25] px-4 py-2 text-xs font-semibold text-white border border-[#29313D]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNextCountdown(null);
                    onNextEpisode?.();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
                >
                  <SkipForward className="h-4 w-4" />
                  Play Now
                </button>
              </div>
            </div>
          )}

          {/* Subtitle appearance rules */}
          <style>{`
            video[data-sub-size="sm"]::cue { font-size: 0.85rem; }
            video[data-sub-size="md"]::cue { font-size: 1.05rem; }
            video[data-sub-size="lg"]::cue { font-size: 1.35rem; }
            video[data-sub-style="boxed"]::cue { background: rgba(8,10,15,0.82); color: #fff; }
            video[data-sub-style="outline"]::cue { background: transparent; color: #fff; text-shadow: 0 2px 6px #000, 0 0 2px #000; }
          `}</style>

          {/* Double-tap gesture feedback */}
          {touchFeedback && (
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 rounded-full bg-black/75 px-4 py-2 text-xs font-extrabold text-[#A3FF12] border border-[#A3FF12]/40 ${
                touchFeedback === 'rewind' ? 'left-6' : 'right-6'
              }`}
            >
              {touchFeedback === 'rewind' ? '↺ -10s' : '+10s ↻'}
            </div>
          )}

          {/* Skip Intro Pill */}
          {introStartSeconds !== null &&
            introEndSeconds !== null &&
            currentTime >= introStartSeconds &&
            currentTime < introEndSeconds && (
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime = introEndSeconds;
                  setCurrentTime(introEndSeconds);
                }}
                className="absolute bottom-16 right-4 z-30 rounded-full bg-[#A3FF12] px-4 py-1.5 text-xs font-extrabold text-[#080A0F] shadow-xl hover:bg-[#b5ff42]"
              >
                Skip Intro →
              </button>
            )}

          {/* Bottom Custom Control Bar */}
          <div
            className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-8 transition-opacity duration-300 sm:px-4 ${
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Seek Bar with Buffered Progress */}
            <div className="relative mb-2.5 flex items-center group/seek">
              <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-white/35"
                  style={{ width: duration > 0 ? `${(bufferedEnd / duration) * 100}%` : '0%' }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#A3FF12]"
                  style={{ width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%' }}
                />
              </div>
              <input
                type="range"
                aria-label="Seek timeline"
                min={0}
                max={duration || 0}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
                className="absolute inset-0 h-4 w-full cursor-pointer opacity-0"
              />
            </div>

            <div className="flex items-center justify-between gap-1 sm:gap-2">
              <div className="flex items-center gap-0.5 sm:gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10 hover:text-[#A3FF12]"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  aria-label="Rewind 10 seconds"
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
                >
                  <Rewind className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  aria-label="Forward 10 seconds"
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
                >
                  <FastForward className="h-4 w-4" />
                </button>

                {/* Volume */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4 text-red-400" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    aria-label="Volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (videoRef.current) {
                        videoRef.current.volume = val;
                        videoRef.current.muted = val === 0;
                      }
                      setVolume(val);
                      setIsMuted(val === 0);
                    }}
                    className="hidden sm:block w-16 accent-[#A3FF12] cursor-pointer"
                  />
                </div>

                <span className="text-[10px] sm:text-xs font-mono text-white/90 ml-1 whitespace-nowrap shrink-0">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="relative flex items-center gap-0.5 sm:gap-2 shrink-0">
                {hasNextEpisode && onNextEpisode && (
                  <button
                    type="button"
                    onClick={onNextEpisode}
                    aria-label="Next episode"
                    className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#A3FF12] hover:text-[#080A0F]"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Next
                  </button>
                )}

                {/* Subtitles menu trigger */}
                {activeSource.subtitles.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowSettingsMenu((m) => (m === 'subtitles' ? 'none' : 'subtitles'))
                    }
                    aria-label="Subtitles"
                    className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg hover:bg-white/10 ${
                      activeSubtitleId !== 'off' ? 'text-[#A3FF12]' : 'text-white'
                    }`}
                  >
                    <Captions className="h-4 w-4" />
                  </button>
                )}

                {/* Settings (Speed / Quality / Audio) */}
                <button
                  type="button"
                  onClick={() =>
                    setShowSettingsMenu((m) => (m === 'settings' ? 'none' : 'settings'))
                  }
                  aria-label="Playback settings"
                  className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
                >
                  <Settings className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handlePiP()}
                  aria-label="Picture in Picture"
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10 hover:text-[#A3FF12]"
                >
                  {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                </button>

                {/* Popover Menus */}
                {showSettingsMenu === 'subtitles' && (
                  <div className="absolute bottom-11 right-0 z-40 w-56 rounded-xl border border-[#29313D] bg-[#12151C]/95 p-2.5 shadow-xl backdrop-blur-md space-y-2.5">
                    <div>
                      <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                        Subtitles (WebVTT)
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubtitleId('off');
                          setShowSettingsMenu('none');
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          activeSubtitleId === 'off'
                            ? 'bg-[#A3FF12] font-bold text-[#080A0F]'
                            : 'text-white hover:bg-white/10'
                        }`}
                      >
                        Off
                      </button>
                      {activeSource.subtitles.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setActiveSubtitleId(sub.id);
                            setShowSettingsMenu('none');
                          }}
                          className={`mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                            activeSubtitleId === sub.id
                              ? 'bg-[#A3FF12] font-bold text-[#080A0F]'
                              : 'text-white hover:bg-white/10'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-[#29313D] pt-2">
                      <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                        Caption Style
                      </p>
                      <div className="grid grid-cols-3 gap-1 mb-1.5">
                        {(['sm', 'md', 'lg'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSubSize(sz)}
                            className={`rounded py-1 text-[11px] font-semibold uppercase ${
                              subSize === sz ? 'bg-[#A3FF12] text-[#080A0F]' : 'bg-[#191D25] text-white'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(['boxed', 'outline'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setSubStyle(st)}
                            className={`rounded py-1 text-[11px] font-semibold capitalize ${
                              subStyle === st ? 'bg-[#A3FF12] text-[#080A0F]' : 'bg-[#191D25] text-white'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {showSettingsMenu === 'settings' && (
                  <div className="absolute bottom-11 right-0 z-40 w-56 rounded-xl border border-[#29313D] bg-[#12151C]/95 p-3 shadow-xl backdrop-blur-md space-y-3">
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                        Playback Speed
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => setPlaybackRate(rate)}
                            className={`rounded-md py-1 text-xs font-semibold ${
                              playbackRate === rate
                                ? 'bg-[#A3FF12] text-[#080A0F]'
                                : 'bg-[#191D25] text-white hover:bg-[#29313D]'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                        Quality
                      </p>
                      {qualityLevels.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (hlsRef.current) hlsRef.current.currentLevel = -1;
                              setActiveQualityIndex(-1);
                            }}
                            className={`rounded-md px-2 py-1 text-xs font-semibold ${
                              activeQualityIndex === -1
                                ? 'bg-[#A3FF12] text-[#080A0F]'
                                : 'bg-[#191D25] text-white'
                            }`}
                          >
                            Auto
                          </button>
                          {qualityLevels.map((lvl) => (
                            <button
                              key={lvl.index}
                              type="button"
                              onClick={() => {
                                if (hlsRef.current) hlsRef.current.currentLevel = lvl.index;
                                setActiveQualityIndex(lvl.index);
                              }}
                              className={`rounded-md px-2 py-1 text-xs font-semibold ${
                                activeQualityIndex === lvl.index
                                  ? 'bg-[#A3FF12] text-[#080A0F]'
                                  : 'bg-[#191D25] text-white'
                              }`}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-block rounded-md bg-[#191D25] px-2.5 py-1 text-xs text-white border border-[#29313D]">
                          {activeSource.quality} (Source Native)
                        </span>
                      )}
                    </div>

                    {audioTracks.length > 1 && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          Audio Track
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {audioTracks.map((trk) => (
                            <button
                              key={trk.id}
                              type="button"
                              onClick={() => {
                                if (hlsRef.current) hlsRef.current.audioTrack = trk.id;
                                setActiveAudioTrack(trk.id);
                              }}
                              className={`rounded-md px-2 py-1 text-xs font-semibold ${
                                activeAudioTrack === trk.id
                                  ? 'bg-[#A3FF12] text-[#080A0F]'
                                  : 'bg-[#191D25] text-white'
                              }`}
                            >
                              {trk.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
