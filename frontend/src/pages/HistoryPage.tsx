import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Play, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MediaType } from '@reelbay/shared';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

interface HistoryItem {
  id: string;
  mediaType: MediaType;
  movieId: string | null;
  tvSeriesId: string | null;
  tmdbId: number | null;
  titleSnapshot: string;
  posterSnapshot: string | null;
  watchedAt: string;
}

export function HistoryPage() {
  const user = useAuthStore((s) => s.user);
  const guestCw = useGuestStore((s) => s.continueWatching);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['user', 'history', user?.id],
    queryFn: () => apiFetch<{ items: HistoryItem[] }>('/user/history'),
    enabled: Boolean(user),
  });

  const clearMutation = useMutation({
    mutationFn: () => apiFetch('/user/history', { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['user', 'history'] }),
  });

  const items: HistoryItem[] = user
    ? data?.items ?? []
    : guestCw.map((g) => ({
        id: g.key,
        mediaType: g.mediaType,
        movieId: g.movieId ?? null,
        tvSeriesId: g.tvSeriesId ?? null,
        tmdbId: g.tmdbId ?? null,
        titleSnapshot: g.titleSnapshot,
        posterSnapshot: g.posterSnapshot ?? null,
        watchedAt: g.updatedAt,
      }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <History className="h-6 w-6 text-[#A3FF12]" /> Watch History
          </h1>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Recently played movies and episodes.
          </p>
        </div>

        {user && items.length > 0 && (
          <button
            type="button"
            onClick={() => clearMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#29313D] bg-[#191D25] px-4 py-2 text-xs font-semibold text-red-400 hover:border-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear History
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-[#191D25]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-12 text-center text-sm text-[#9CA3AF]">
          No playback history recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const targetId =
              item.movieId ??
              item.tvSeriesId ??
              (item.tmdbId ? `tmdb-${item.mediaType.toLowerCase()}-${item.tmdbId}` : '');
            const watchUrl =
              item.mediaType === 'TV'
                ? `/watch/tv/${targetId}/1/1`
                : `/watch/movie/${targetId}`;
            return (
              <Link
                key={item.id}
                to={watchUrl}
                className="flex items-center justify-between gap-4 rounded-2xl border border-[#29313D] bg-[#12151C] p-3 hover:border-[#A3FF12]/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-[#191D25]">
                    {item.posterSnapshot && (
                      <img
                        src={item.posterSnapshot}
                        alt={item.titleSnapshot}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{item.titleSnapshot}</p>
                    <p className="text-xs text-[#9CA3AF]">
                      {item.mediaType} • {new Date(item.watchedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F]">
                  <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
