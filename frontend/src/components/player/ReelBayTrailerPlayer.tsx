import {
  AlertTriangle,
  ExternalLink,
  FastForward,
  Maximize,
  Minimize,
  Moon,
  Pause,
  Play,
  Rewind,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface TrailerVideoItem {
  id: string;
  key: string;
  name: string;
  type: string;
  official: boolean;
  embedUrl: string;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVolume: () => number;
  setVolume: (vol: number) => void;
  isMuted: () => boolean;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getPlayerState?: () => number;
  getVideoLoadedFraction: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const existingCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      existingCallback?.();
      if (window.YT) resolve(window.YT);
      else reject(new Error('YouTube IFrame API failed to initialize'));
    };

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => reject(new Error('Failed to load YouTube IFrame API'));
    document.head.appendChild(script);
  });

  return ytApiPromise;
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

interface ReelBayTrailerPlayerProps {
  title: string;
  year?: number | string | null;
  poster?: string | null;
  trailers: TrailerVideoItem[];
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
}

export function ReelBayTrailerPlayer({
  title,
  year,
  poster,
  trailers,
  focusMode = false,
  onToggleFocusMode,
}: ReelBayTrailerPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountNodeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadedFraction, setLoadedFraction] = useState(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);

  const activeTrailer = trailers[selectedIdx] ?? trailers[0] ?? null;

  useEffect(() => {
    setSelectedIdx(0);
    setErrorCode(null);
  }, [title, trailers.length]);

  const scheduleHide = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlaying && !showSettings) {
        setControlsVisible(false);
      }
    }, 3000);
  }, [isPlaying, showSettings]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Mount YouTube IFrame Player API inside our custom shell
  useEffect(() => {
    if (!activeTrailer || !mountNodeRef.current) return;

    let cancelled = false;
    setIsReady(false);
    setIsPlaying(false);
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(0);
    setErrorCode(null);

    mountNodeRef.current.innerHTML = '';
    const slot = document.createElement('div');
    slot.className = 'w-full h-full';
    mountNodeRef.current.appendChild(slot);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        const player = new YT.Player(slot, {
          host: 'https://www.youtube-nocookie.com',
          videoId: activeTrailer.key,
          playerVars: {
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (evt) => {
              if (cancelled) return;
              playerRef.current = evt.target;
              setIsReady(true);
              setIsBuffering(false);
              setDuration(evt.target.getDuration() || 0);
            },
            onStateChange: (evt) => {
              if (cancelled) return;
              const S = YT.PlayerState;
              if (evt.data === S.PLAYING) {
                setIsPlaying(true);
                setIsBuffering(false);
                setDuration(playerRef.current?.getDuration() || 0);
              } else if (evt.data === S.PAUSED || evt.data === S.ENDED) {
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (evt.data === S.BUFFERING) {
                setIsBuffering(true);
              }
            },
            onError: (evt) => {
              if (cancelled) return;
              setIsBuffering(false);
              setIsPlaying(false);
              // Try next trailer automatically if embed is restricted (101/150)
              if ((evt.data === 101 || evt.data === 150) && selectedIdx + 1 < trailers.length) {
                setSelectedIdx((i) => i + 1);
              } else {
                setErrorCode(evt.data);
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          setIsBuffering(false);
          setErrorCode(-1);
        }
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [activeTrailer?.key, selectedIdx, trailers.length]);

  // Poll YouTube player progress & state smoothly
  useEffect(() => {
    if (!isReady) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime();
        const dur = p.getDuration();
        if (Number.isFinite(cur)) setCurrentTime(cur);
        if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        const frac = p.getVideoLoadedFraction();
        if (Number.isFinite(frac)) setLoadedFraction(frac);
        const state = p.getPlayerState?.();
        if (state === 1) {
          setIsPlaying(true);
          setIsBuffering(false);
        } else if (state === 2 || state === 0) {
          setIsPlaying(false);
          setIsBuffering(false);
        } else if (state === 3) {
          setIsBuffering(true);
        }
      } catch {
        // ignore
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [isReady]);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p || !isReady) return;
    if (isPlaying) p.pauseVideo();
    else p.playVideo();
  }, [isPlaying, isReady]);

  const seekBy = useCallback(
    (delta: number) => {
      const p = playerRef.current;
      if (!p || !isReady) return;
      const next = Math.max(0, Math.min(duration || 0, currentTime + delta));
      p.seekTo(next, true);
      setCurrentTime(next);
    },
    [currentTime, duration, isReady],
  );

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p || !isReady) return;
    if (isMuted) {
      p.unMute();
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  }, [isMuted, isReady]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      // ignore
    }
  }, []);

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
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seekBy, toggleFullscreen, toggleMute, togglePlay]);

  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${title}${year ? ` ${year}` : ''} official trailer`,
  )}`;

  if (!activeTrailer) {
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
          <h3 className="font-display text-lg font-bold text-white">No TMDB Trailer Listed</h3>
          <p className="text-sm text-[#9CA3AF]">
            TMDB does not have an indexed YouTube trailer for &ldquo;{title}&rdquo; yet.
          </p>
          <a
            href={youtubeSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-5 py-2.5 text-xs font-bold text-[#080A0F] hover:bg-[#b5ff42]"
          >
            Search Official Trailer on YouTube
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleHide}
      onTouchStart={scheduleHide}
      className={`group relative aspect-video w-full overflow-hidden rounded-2xl border border-[#29313D] bg-black shadow-2xl ${
        focusMode ? 'ring-2 ring-[#A3FF12]/40' : ''
      }`}
    >
      {/* YouTube IFrame API Surface (pointer-events-none so our ReelBay controls handle interaction) */}
      <div ref={mountNodeRef} className="h-full w-full pointer-events-none" />

      {/* Top Overlay Bar */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent px-3 py-2.5 sm:px-4 sm:py-3 transition-opacity duration-300 ${
          controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 rounded-md bg-[#A3FF12] px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-[#080A0F]">
            OFFICIAL TRAILER
          </span>
          <span className="min-w-0 truncate text-xs sm:text-sm font-semibold text-white">
            {title} — {activeTrailer.name}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {trailers.length > 1 && (
            <select
              aria-label="Select trailer"
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="hidden sm:block h-8 max-w-[180px] truncate rounded-lg border border-[#29313D] bg-black/80 px-2.5 py-0 text-xs leading-8 text-white"
            >
              {trailers.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.type}: {t.name}
                </option>
              ))}
            </select>
          )}
          <a
            href={`https://www.youtube.com/watch?v=${activeTrailer.key}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on YouTube"
            className="inline-flex items-center gap-1 rounded-lg bg-black/65 px-2.5 py-1 text-xs font-medium text-white border border-[#29313D] hover:border-[#A3FF12]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden md:inline">YouTube</span>
          </a>
          {onToggleFocusMode && (
            <button
              type="button"
              onClick={onToggleFocusMode}
              className="inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1 text-xs font-medium text-white border border-[#29313D] hover:border-[#A3FF12]"
            >
              <Moon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{focusMode ? 'Exit Focus' : 'Focus'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Click-to-play / Center Play Overlay */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause trailer' : 'Play trailer'}
        className="absolute inset-0 z-10 flex items-center justify-center bg-transparent"
      >
        {isBuffering && errorCode === null && (
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#A3FF12]/25 border-t-[#A3FF12]" />
        )}
        {!isPlaying && !isBuffering && errorCode === null && (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F] shadow-[0_0_32px_rgba(163,255,18,0.55)] transition-transform hover:scale-105">
            <Play className="h-7 w-7 fill-current translate-x-[2px]" />
          </span>
        )}
      </button>

      {/* Error Overlay (e.g., uploader disabled embed) */}
      {errorCode !== null && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#080A0F]/92 p-6 text-center">
          <AlertTriangle className="h-10 w-10 text-amber-400 mb-3" />
          <h4 className="font-display text-base sm:text-lg font-bold text-white">
            YouTube Embed Restricted
          </h4>
          <p className="mt-1 max-w-md text-xs sm:text-sm text-[#9CA3AF]">
            The rights holder disabled embedded playback for this trailer (error {errorCode}). You can watch it directly on YouTube.
          </p>
          <a
            href={`https://www.youtube.com/watch?v=${activeTrailer.key}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            Watch Trailer on YouTube
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Custom ReelBay Bottom Control Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-8 transition-opacity duration-300 sm:px-4 ${
          controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative mb-2.5 flex items-center">
          <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-white/35"
              style={{ width: `${Math.min(100, loadedFraction * 100)}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#A3FF12]"
              style={{ width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%' }}
            />
          </div>
          <input
            type="range"
            aria-label="Seek trailer timeline"
            min={0}
            max={duration || 0}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              playerRef.current?.seekTo(val, true);
              setCurrentTime(val);
            }}
            className="absolute inset-0 h-4 w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="flex items-center justify-between gap-1 sm:gap-2">
          <div className="flex items-center gap-0.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={togglePlay}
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
                aria-label="Trailer volume"
                min={0}
                max={100}
                step={5}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  playerRef.current?.setVolume(val);
                  if (val > 0 && isMuted) playerRef.current?.unMute();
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
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              aria-label="Trailer playback settings"
              className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white hover:bg-white/10 hover:text-[#A3FF12]"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>

            {showSettings && (
              <div className="absolute bottom-11 right-0 z-40 w-48 rounded-xl border border-[#29313D] bg-[#12151C]/95 p-3 shadow-xl backdrop-blur-md space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Trailer Speed
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        playerRef.current?.setPlaybackRate(rate);
                        setPlaybackRate(rate);
                        setShowSettings(false);
                      }}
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
