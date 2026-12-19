import type { MediaType } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';

export const userService = {
  async getWatchlist(userId: string) {
    return prisma.watchlist.findMany({
      where: { userId },
      include: {
        movie: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, releaseDate: true, quality: true, tmdbVoteAverage: true } },
        tvSeries: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, firstAirDate: true, quality: true, tmdbVoteAverage: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async toggleWatchlist(
    userId: string,
    input: {
      mediaType: MediaType;
      movieId?: string;
      tvSeriesId?: string;
      tmdbId?: number;
      titleSnapshot: string;
      posterSnapshot?: string | null;
    },
  ) {
    const existing = await prisma.watchlist.findFirst({
      where: {
        userId,
        mediaType: input.mediaType,
        ...(input.movieId ? { movieId: input.movieId } : {}),
        ...(input.tvSeriesId ? { tvSeriesId: input.tvSeriesId } : {}),
        ...(!input.movieId && !input.tvSeriesId && input.tmdbId ? { tmdbId: input.tmdbId } : {}),
      },
    });

    if (existing) {
      await prisma.watchlist.delete({ where: { id: existing.id } });
      return { saved: false, item: null };
    }

    const item = await prisma.watchlist.create({
      data: {
        userId,
        mediaType: input.mediaType,
        movieId: input.movieId ?? null,
        tvSeriesId: input.tvSeriesId ?? null,
        tmdbId: input.tmdbId ?? null,
        titleSnapshot: input.titleSnapshot,
        posterSnapshot: input.posterSnapshot ?? null,
      },
    });
    return { saved: true, item };
  },

  async getFavourites(userId: string) {
    return prisma.favourite.findMany({
      where: { userId },
      include: {
        movie: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, quality: true } },
        tvSeries: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, quality: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async toggleFavourite(
    userId: string,
    input: {
      mediaType: MediaType;
      movieId?: string;
      tvSeriesId?: string;
      tmdbId?: number;
      titleSnapshot: string;
      posterSnapshot?: string | null;
    },
  ) {
    const existing = await prisma.favourite.findFirst({
      where: {
        userId,
        mediaType: input.mediaType,
        ...(input.movieId ? { movieId: input.movieId } : {}),
        ...(input.tvSeriesId ? { tvSeriesId: input.tvSeriesId } : {}),
        ...(!input.movieId && !input.tvSeriesId && input.tmdbId ? { tmdbId: input.tmdbId } : {}),
      },
    });

    if (existing) {
      await prisma.favourite.delete({ where: { id: existing.id } });
      return { favourited: false, item: null };
    }

    const item = await prisma.favourite.create({
      data: {
        userId,
        mediaType: input.mediaType,
        movieId: input.movieId ?? null,
        tvSeriesId: input.tvSeriesId ?? null,
        tmdbId: input.tmdbId ?? null,
        titleSnapshot: input.titleSnapshot,
        posterSnapshot: input.posterSnapshot ?? null,
      },
    });
    return { favourited: true, item };
  },

  async getContinueWatching(userId: string, limit = 20) {
    return prisma.watchProgress.findMany({
      where: { userId, completed: false, positionSeconds: { gt: 0 } },
      include: {
        movie: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, backdropPath: true, runtime: true } },
        tvSeries: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true, backdropPath: true } },
        episode: { select: { id: true, seasonNumber: true, episodeNumber: true, title: true, stillPath: true, runtime: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  },

  async upsertWatchProgress(
    userId: string,
    input: {
      mediaType: MediaType;
      movieId?: string;
      tvSeriesId?: string;
      episodeId?: string;
      tmdbId?: number;
      seasonNumber?: number;
      episodeNumber?: number;
      titleSnapshot: string;
      posterSnapshot?: string | null;
      positionSeconds: number;
      durationSeconds: number;
      lastProviderId?: string;
    },
  ) {
    const completed =
      input.durationSeconds >= 15 && input.positionSeconds / input.durationSeconds >= 0.92;

    if (input.mediaType === 'MOVIE' && input.movieId) {
      return prisma.watchProgress.upsert({
        where: {
          userId_mediaType_movieId: {
            userId,
            mediaType: 'MOVIE',
            movieId: input.movieId,
          },
        },
        update: {
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          completed,
          lastProviderId: input.lastProviderId ?? null,
          titleSnapshot: input.titleSnapshot,
          posterSnapshot: input.posterSnapshot ?? null,
        },
        create: {
          userId,
          mediaType: 'MOVIE',
          movieId: input.movieId,
          tmdbId: input.tmdbId ?? null,
          titleSnapshot: input.titleSnapshot,
          posterSnapshot: input.posterSnapshot ?? null,
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          completed,
          lastProviderId: input.lastProviderId ?? null,
        },
      });
    }

    if (input.mediaType === 'TV' && input.episodeId) {
      return prisma.watchProgress.upsert({
        where: {
          userId_mediaType_episodeId: {
            userId,
            mediaType: 'TV',
            episodeId: input.episodeId,
          },
        },
        update: {
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          completed,
          lastProviderId: input.lastProviderId ?? null,
          seasonNumber: input.seasonNumber ?? null,
          episodeNumber: input.episodeNumber ?? null,
          titleSnapshot: input.titleSnapshot,
          posterSnapshot: input.posterSnapshot ?? null,
        },
        create: {
          userId,
          mediaType: 'TV',
          tvSeriesId: input.tvSeriesId ?? null,
          episodeId: input.episodeId,
          tmdbId: input.tmdbId ?? null,
          seasonNumber: input.seasonNumber ?? null,
          episodeNumber: input.episodeNumber ?? null,
          titleSnapshot: input.titleSnapshot,
          posterSnapshot: input.posterSnapshot ?? null,
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          completed,
          lastProviderId: input.lastProviderId ?? null,
        },
      });
    }

    // Fallback for TMDB-only watch progress without local movie/episode ID
    const existing = await prisma.watchProgress.findFirst({
      where: {
        userId,
        mediaType: input.mediaType,
        tmdbId: input.tmdbId ?? -1,
        seasonNumber: input.seasonNumber ?? null,
        episodeNumber: input.episodeNumber ?? null,
      },
    });
    if (existing) {
      return prisma.watchProgress.update({
        where: { id: existing.id },
        data: {
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          completed,
          lastProviderId: input.lastProviderId ?? null,
        },
      });
    }
    return prisma.watchProgress.create({
      data: {
        userId,
        mediaType: input.mediaType,
        tmdbId: input.tmdbId ?? null,
        seasonNumber: input.seasonNumber ?? null,
        episodeNumber: input.episodeNumber ?? null,
        titleSnapshot: input.titleSnapshot,
        posterSnapshot: input.posterSnapshot ?? null,
        positionSeconds: input.positionSeconds,
        durationSeconds: input.durationSeconds,
        completed,
        lastProviderId: input.lastProviderId ?? null,
      },
    });
  },

  async recordWatchHistory(
    userId: string,
    input: {
      mediaType: MediaType;
      movieId?: string;
      tvSeriesId?: string;
      episodeId?: string;
      tmdbId?: number;
      titleSnapshot: string;
      posterSnapshot?: string | null;
    },
  ) {
    return prisma.watchHistory.create({
      data: {
        userId,
        mediaType: input.mediaType,
        movieId: input.movieId ?? null,
        tvSeriesId: input.tvSeriesId ?? null,
        episodeId: input.episodeId ?? null,
        tmdbId: input.tmdbId ?? null,
        titleSnapshot: input.titleSnapshot,
        posterSnapshot: input.posterSnapshot ?? null,
      },
    });
  },

  async getWatchHistory(userId: string, limit = 50) {
    return prisma.watchHistory.findMany({
      where: { userId },
      include: {
        movie: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true } },
        tvSeries: { select: { id: true, tmdbId: true, title: true, slug: true, posterPath: true } },
        episode: { select: { id: true, seasonNumber: true, episodeNumber: true, title: true } },
      },
      orderBy: { watchedAt: 'desc' },
      take: limit,
    });
  },

  async getSearchHistory(userId: string, limit = 15) {
    return prisma.searchHistory.findMany({
      where: { userId },
      orderBy: { searchedAt: 'desc' },
      take: limit,
    });
  },

  async clearWatchHistory(userId: string) {
    await prisma.watchHistory.deleteMany({ where: { userId } });
    return { cleared: true };
  },

  async syncGuestState(
    userId: string,
    payload: {
      watchlist?: Array<{
        mediaType: MediaType;
        movieId?: string;
        tvSeriesId?: string;
        tmdbId?: number;
        titleSnapshot: string;
        posterSnapshot?: string | null;
      }>;
      favourites?: Array<{
        mediaType: MediaType;
        movieId?: string;
        tvSeriesId?: string;
        tmdbId?: number;
        titleSnapshot: string;
        posterSnapshot?: string | null;
      }>;
      progress?: Array<{
        mediaType: MediaType;
        movieId?: string;
        tvSeriesId?: string;
        episodeId?: string;
        tmdbId?: number;
        seasonNumber?: number;
        episodeNumber?: number;
        titleSnapshot: string;
        posterSnapshot?: string | null;
        positionSeconds: number;
        durationSeconds: number;
      }>;
    },
  ) {
    for (const w of payload.watchlist ?? []) {
      const exists = await prisma.watchlist.findFirst({
        where: {
          userId,
          mediaType: w.mediaType,
          ...(w.movieId ? { movieId: w.movieId } : {}),
          ...(w.tvSeriesId ? { tvSeriesId: w.tvSeriesId } : {}),
          ...(!w.movieId && !w.tvSeriesId && w.tmdbId ? { tmdbId: w.tmdbId } : {}),
        },
      });
      if (!exists) {
        await prisma.watchlist.create({
          data: {
            userId,
            mediaType: w.mediaType,
            movieId: w.movieId ?? null,
            tvSeriesId: w.tvSeriesId ?? null,
            tmdbId: w.tmdbId ?? null,
            titleSnapshot: w.titleSnapshot,
            posterSnapshot: w.posterSnapshot ?? null,
          },
        });
      }
    }

    for (const f of payload.favourites ?? []) {
      const exists = await prisma.favourite.findFirst({
        where: {
          userId,
          mediaType: f.mediaType,
          ...(f.movieId ? { movieId: f.movieId } : {}),
          ...(f.tvSeriesId ? { tvSeriesId: f.tvSeriesId } : {}),
          ...(!f.movieId && !f.tvSeriesId && f.tmdbId ? { tmdbId: f.tmdbId } : {}),
        },
      });
      if (!exists) {
        await prisma.favourite.create({
          data: {
            userId,
            mediaType: f.mediaType,
            movieId: f.movieId ?? null,
            tvSeriesId: f.tvSeriesId ?? null,
            tmdbId: f.tmdbId ?? null,
            titleSnapshot: f.titleSnapshot,
            posterSnapshot: f.posterSnapshot ?? null,
          },
        });
      }
    }

    for (const p of payload.progress ?? []) {
      await this.upsertWatchProgress(userId, p);
    }

    return { synced: true };
  },

  async getProfiles(userId: string) {
    let profiles = await prisma.viewerProfile.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (profiles.length === 0) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { displayName: true, preferredLanguage: true },
      });
      const primary = await prisma.viewerProfile.create({
        data: {
          userId,
          name: user?.displayName || 'Primary',
          avatarColor: '#A3FF12',
          isKids: false,
          preferredLanguage: user?.preferredLanguage || 'en',
        },
      });
      profiles = [primary];
    }
    return profiles;
  },

  async createProfile(
    userId: string,
    input: { name: string; avatarColor?: string; isKids?: boolean; preferredLanguage?: string },
  ) {
    return prisma.viewerProfile.create({
      data: {
        userId,
        name: input.name.trim(),
        avatarColor: input.avatarColor ?? (input.isKids ? '#38BDF8' : '#A3FF12'),
        isKids: Boolean(input.isKids),
        preferredLanguage: input.preferredLanguage ?? 'en',
      },
    });
  },

  async updateProfile(
    userId: string,
    profileId: string,
    input: { name?: string; avatarColor?: string; isKids?: boolean; preferredLanguage?: string },
  ) {
    const existing = await prisma.viewerProfile.findFirst({
      where: { id: profileId, userId },
    });
    if (!existing) throw new Error('Profile not found');
    return prisma.viewerProfile.update({
      where: { id: profileId },
      data: input,
    });
  },

  async deleteProfile(userId: string, profileId: string) {
    await prisma.viewerProfile.deleteMany({
      where: { id: profileId, userId },
    });
    return { deleted: true };
  },
};
