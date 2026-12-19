import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MediaType } from '@reelbay/shared';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

export interface SavedMediaEntry {
  id: string;
  mediaType: MediaType;
  movieId?: string | null;
  tvSeriesId?: string | null;
  tmdbId?: number | null;
  titleSnapshot: string;
  posterSnapshot?: string | null;
  createdAt?: string;
}

export function useUserMedia() {
  const user = useAuthStore((s) => s.user);
  const guest = useGuestStore();
  const queryClient = useQueryClient();

  const watchlistQuery = useQuery({
    queryKey: ['user', 'watchlist', user?.id],
    queryFn: () => apiFetch<{ items: SavedMediaEntry[] }>('/user/watchlist'),
    enabled: Boolean(user),
  });

  const favouritesQuery = useQuery({
    queryKey: ['user', 'favourites', user?.id],
    queryFn: () => apiFetch<{ items: SavedMediaEntry[] }>('/user/favourites'),
    enabled: Boolean(user),
  });

  const continueWatchingQuery = useQuery({
    queryKey: ['user', 'continue-watching', user?.id],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          mediaType: MediaType;
          movieId?: string | null;
          tvSeriesId?: string | null;
          episodeId?: string | null;
          tmdbId?: number | null;
          seasonNumber?: number | null;
          episodeNumber?: number | null;
          titleSnapshot: string;
          posterSnapshot?: string | null;
          positionSeconds: number;
          durationSeconds: number;
        }>;
      }>('/user/continue-watching'),
    enabled: Boolean(user),
  });

  const isInWatchlist = (mediaType: MediaType, targetId: string, tmdbId?: number | null) => {
    if (user) {
      return (watchlistQuery.data?.items ?? []).some(
        (i) =>
          i.mediaType === mediaType &&
          (i.movieId === targetId ||
            i.tvSeriesId === targetId ||
            (tmdbId && i.tmdbId === tmdbId)),
      );
    }
    const key = `${mediaType}:${targetId}`;
    return guest.watchlist.some((w) => w.key === key);
  };

  const isFavourite = (mediaType: MediaType, targetId: string, tmdbId?: number | null) => {
    if (user) {
      return (favouritesQuery.data?.items ?? []).some(
        (i) =>
          i.mediaType === mediaType &&
          (i.movieId === targetId ||
            i.tvSeriesId === targetId ||
            (tmdbId && i.tmdbId === tmdbId)),
      );
    }
    const key = `${mediaType}:${targetId}`;
    return guest.favourites.some((f) => f.key === key);
  };

  const toggleWatchlist = async (payload: {
    mediaType: MediaType;
    targetId: string;
    movieId?: string;
    tvSeriesId?: string;
    tmdbId?: number | null;
    titleSnapshot: string;
    posterSnapshot?: string | null;
  }) => {
    if (user) {
      await apiFetch('/user/watchlist/toggle', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: payload.mediaType,
          movieId: payload.movieId,
          tvSeriesId: payload.tvSeriesId,
          tmdbId: payload.tmdbId ?? undefined,
          titleSnapshot: payload.titleSnapshot,
          posterSnapshot: payload.posterSnapshot ?? null,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['user', 'watchlist'] });
      return;
    }

    guest.toggleWatchlist({
      key: `${payload.mediaType}:${payload.targetId}`,
      mediaType: payload.mediaType,
      movieId: payload.movieId,
      tvSeriesId: payload.tvSeriesId,
      tmdbId: payload.tmdbId ?? undefined,
      titleSnapshot: payload.titleSnapshot,
      posterSnapshot: payload.posterSnapshot ?? null,
    });
  };

  const toggleFavourite = async (payload: {
    mediaType: MediaType;
    targetId: string;
    movieId?: string;
    tvSeriesId?: string;
    tmdbId?: number | null;
    titleSnapshot: string;
    posterSnapshot?: string | null;
  }) => {
    if (user) {
      await apiFetch('/user/favourites/toggle', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: payload.mediaType,
          movieId: payload.movieId,
          tvSeriesId: payload.tvSeriesId,
          tmdbId: payload.tmdbId ?? undefined,
          titleSnapshot: payload.titleSnapshot,
          posterSnapshot: payload.posterSnapshot ?? null,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['user', 'favourites'] });
      return;
    }

    guest.toggleFavourite({
      key: `${payload.mediaType}:${payload.targetId}`,
      mediaType: payload.mediaType,
      movieId: payload.movieId,
      tvSeriesId: payload.tvSeriesId,
      tmdbId: payload.tmdbId ?? undefined,
      titleSnapshot: payload.titleSnapshot,
      posterSnapshot: payload.posterSnapshot ?? null,
    });
  };

  const saveProgress = async (payload: {
    mediaType: MediaType;
    targetId: string;
    movieId?: string;
    tvSeriesId?: string;
    episodeId?: string;
    tmdbId?: number | null;
    seasonNumber?: number;
    episodeNumber?: number;
    titleSnapshot: string;
    posterSnapshot?: string | null;
    positionSeconds: number;
    durationSeconds: number;
    lastProviderId?: string;
  }) => {
    if (user) {
      await apiFetch('/user/progress', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: payload.mediaType,
          movieId: payload.movieId,
          tvSeriesId: payload.tvSeriesId,
          episodeId: payload.episodeId,
          tmdbId: payload.tmdbId ?? undefined,
          seasonNumber: payload.seasonNumber,
          episodeNumber: payload.episodeNumber,
          titleSnapshot: payload.titleSnapshot,
          posterSnapshot: payload.posterSnapshot ?? null,
          positionSeconds: payload.positionSeconds,
          durationSeconds: payload.durationSeconds,
          lastProviderId: payload.lastProviderId,
        }),
      });
      return;
    }

    guest.saveProgress({
      key: `${payload.mediaType}:${payload.targetId}:${payload.seasonNumber ?? 0}:${payload.episodeNumber ?? 0}`,
      mediaType: payload.mediaType,
      movieId: payload.movieId,
      tvSeriesId: payload.tvSeriesId,
      episodeId: payload.episodeId,
      tmdbId: payload.tmdbId ?? undefined,
      seasonNumber: payload.seasonNumber,
      episodeNumber: payload.episodeNumber,
      titleSnapshot: payload.titleSnapshot,
      posterSnapshot: payload.posterSnapshot ?? null,
      positionSeconds: payload.positionSeconds,
      durationSeconds: payload.durationSeconds,
    });
  };

  const watchlistItems = user
    ? watchlistQuery.data?.items ?? []
    : guest.watchlist.map((g) => ({
        id: g.key,
        mediaType: g.mediaType,
        movieId: g.movieId ?? null,
        tvSeriesId: g.tvSeriesId ?? null,
        tmdbId: g.tmdbId ?? null,
        titleSnapshot: g.titleSnapshot,
        posterSnapshot: g.posterSnapshot ?? null,
      }));

  const continueWatchingItems = user
    ? continueWatchingQuery.data?.items ?? []
    : guest.continueWatching.map((g) => ({
        id: g.key,
        mediaType: g.mediaType,
        movieId: g.movieId ?? null,
        tvSeriesId: g.tvSeriesId ?? null,
        episodeId: g.episodeId ?? null,
        tmdbId: g.tmdbId ?? null,
        seasonNumber: g.seasonNumber ?? null,
        episodeNumber: g.episodeNumber ?? null,
        titleSnapshot: g.titleSnapshot,
        posterSnapshot: g.posterSnapshot ?? null,
        positionSeconds: g.positionSeconds,
        durationSeconds: g.durationSeconds,
      }));

  return {
    watchlistItems,
    favouritesItems: user ? favouritesQuery.data?.items ?? [] : guest.favourites,
    continueWatchingItems,
    isInWatchlist,
    isFavourite,
    toggleWatchlist,
    toggleFavourite,
    saveProgress,
    isLoadingWatchlist: watchlistQuery.isLoading,
  };
}
