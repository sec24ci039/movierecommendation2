import type { ContentStatus, HealthStatus, ProviderSourceType, SourceMediaType } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import { providerRegistry } from '../providers/registry.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { tmdbService } from './tmdb.service.js';

function slugify(title: string, suffix?: string | number): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return suffix !== undefined ? `${base || 'item'}-${suffix}` : base || `item-${Date.now()}`;
}

export const adminService = {
  async logAction(
    adminUserId: string,
    action: string,
    entityType: string,
    entityId?: string,
    detailsJson?: Record<string, unknown>,
    ipAddress?: string,
  ) {
    await prisma.adminLog.create({
      data: {
        adminUserId,
        action,
        entityType,
        entityId: entityId ?? null,
        detailsJson: detailsJson ? (detailsJson as object) : undefined,
        ipAddress: ipAddress ?? null,
      },
    });
  },

  async getDashboardStats() {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalMovies,
      totalSeries,
      totalEpisodes,
      totalProviders,
      configuredSources,
      playbackFailures,
      dailyActiveUsers,
      monthlyActiveUsers,
      popularSearches,
      mostWatchedRaw,
      recentFailures,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.movie.count({ where: { status: { not: 'ARCHIVED' } } }),
      prisma.tVSeries.count({ where: { status: { not: 'ARCHIVED' } } }),
      prisma.episode.count(),
      prisma.streamingProvider.count(),
      prisma.streamingSource.count({ where: { isEnabled: true, mediaUrl: { not: '' } } }),
      prisma.analyticsEvent.count({ where: { eventType: 'PLAY_ERROR' } }),
      prisma.user.count({ where: { lastActiveAt: { gte: oneDayAgo } } }),
      prisma.user.count({ where: { lastActiveAt: { gte: thirtyDaysAgo } } }),
      prisma.searchHistory.groupBy({
        by: ['query'],
        _count: { query: true },
        orderBy: { _count: { query: 'desc' } },
        take: 10,
      }),
      prisma.watchHistory.groupBy({
        by: ['titleSnapshot', 'mediaType'],
        _count: { titleSnapshot: true },
        orderBy: { _count: { titleSnapshot: 'desc' } },
        take: 8,
      }),
      prisma.streamingSource.findMany({
        where: { OR: [{ verificationState: 'FAILED' }, { failureCount: { gt: 0 } }] },
        include: {
          provider: { select: { name: true, key: true } },
          movie: { select: { title: true } },
          episode: { select: { title: true, seasonNumber: true, episodeNumber: true } },
        },
        orderBy: { failureCount: 'desc' },
        take: 10,
      }),
    ]);

    return {
      totals: {
        users: totalUsers,
        movies: totalMovies,
        tvSeries: totalSeries,
        episodes: totalEpisodes,
        providers: totalProviders,
        configuredSources,
        playbackFailures,
        dailyActiveUsers,
        monthlyActiveUsers,
      },
      popularSearches: popularSearches.map((s) => ({
        query: s.query,
        count: s._count.query,
      })),
      mostWatched: mostWatchedRaw.map((m) => ({
        title: m.titleSnapshot,
        mediaType: m.mediaType,
        views: m._count.titleSnapshot,
      })),
      recentFailures,
    };
  },

  async listMovies(search?: string) {
    return prisma.movie.findMany({
      where: search
        ? { title: { contains: search, mode: 'insensitive' } }
        : undefined,
      include: {
        genres: { include: { genre: true } },
        _count: { select: { streamingSources: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  },

  async createMovie(
    adminUserId: string,
    data: {
      title: string;
      tmdbId?: number | null;
      overview?: string | null;
      tagline?: string | null;
      posterPath?: string | null;
      backdropPath?: string | null;
      releaseDate?: string | null;
      runtime?: number | null;
      quality?: string;
      trailerUrl?: string | null;
      originalLanguageCode?: string | null;
      countryCode?: string | null;
      isFeatured?: boolean;
      isTrending?: boolean;
      status?: ContentStatus;
      genreIds?: string[];
    },
  ) {
    const slug = slugify(data.title, data.tmdbId ?? Date.now().toString().slice(-5));
    const movie = await prisma.movie.create({
      data: {
        title: data.title.trim(),
        slug,
        tmdbId: data.tmdbId ?? null,
        overview: data.overview ?? null,
        tagline: data.tagline ?? null,
        posterPath: data.posterPath ?? null,
        backdropPath: data.backdropPath ?? null,
        releaseDate: data.releaseDate ? new Date(data.releaseDate) : null,
        runtime: data.runtime ?? null,
        quality: data.quality ?? 'HD',
        trailerUrl: data.trailerUrl ?? null,
        originalLanguageCode: data.originalLanguageCode ?? null,
        countryCode: data.countryCode ?? null,
        isFeatured: Boolean(data.isFeatured),
        isTrending: Boolean(data.isTrending),
        status: data.status ?? 'PUBLISHED',
        ...(data.genreIds && data.genreIds.length > 0
          ? {
              genres: {
                create: data.genreIds.map((genreId) => ({ genreId })),
              },
            }
          : {}),
      },
      include: { genres: { include: { genre: true } } },
    });

    await this.logAction(adminUserId, 'CREATE_MOVIE', 'MOVIE', movie.id, { title: movie.title });
    return movie;
  },

  async importMovieFromTmdb(adminUserId: string, tmdbId: number) {
    const details = await tmdbService.getMovieDetails(tmdbId);
    if (!details) {
      throw new BadRequestError(
        'Could not fetch movie from TMDB. Check TMDB credentials or verify the TMDB ID.',
      );
    }

    if (details.originalLanguageCode) {
      await prisma.language.upsert({
        where: { code: details.originalLanguageCode },
        update: {},
        create: {
          code: details.originalLanguageCode,
          name: details.originalLanguageCode.toUpperCase(),
        },
      });
    }

    const firstCountry = details.countries[0];
    if (firstCountry) {
      await prisma.country.upsert({
        where: { code: firstCountry.code },
        update: {},
        create: { code: firstCountry.code, name: firstCountry.name },
      });
    }

    const genreRecords = [];
    for (const g of details.genres) {
      const gSlug = slugify(g.name);
      const found = await prisma.genre.findFirst({
        where: { OR: [{ tmdbId: g.tmdbId }, { slug: gSlug }] },
      });
      const rec = found
        ? await prisma.genre.update({
            where: { id: found.id },
            data: { name: g.name, tmdbId: found.tmdbId ?? g.tmdbId },
          })
        : await prisma.genre.create({
            data: {
              tmdbId: g.tmdbId,
              name: g.name,
              slug: gSlug,
              mediaType: 'MOVIE',
            },
          });
      genreRecords.push(rec);
    }

    const existing = await prisma.movie.findUnique({ where: { tmdbId } });
    const movie = existing
      ? await prisma.movie.update({
          where: { id: existing.id },
          data: {
            title: details.title,
            originalTitle: details.originalTitle,
            tagline: details.tagline,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            releaseDate: details.releaseDate ? new Date(details.releaseDate) : null,
            runtime: details.runtime,
            tmdbVoteAverage: details.tmdbVoteAverage,
            tmdbVoteCount: details.tmdbVoteCount,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            imdbId: details.imdbId,
            originalLanguageCode: details.originalLanguageCode,
            countryCode: firstCountry?.code ?? null,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
            watchProvidersJson: details.watchProviders as object,
          },
        })
      : await prisma.movie.create({
          data: {
            tmdbId,
            title: details.title,
            slug: slugify(details.title, tmdbId),
            originalTitle: details.originalTitle,
            tagline: details.tagline,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            releaseDate: details.releaseDate ? new Date(details.releaseDate) : null,
            runtime: details.runtime,
            tmdbVoteAverage: details.tmdbVoteAverage,
            tmdbVoteCount: details.tmdbVoteCount,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            imdbId: details.imdbId,
            originalLanguageCode: details.originalLanguageCode,
            countryCode: firstCountry?.code ?? null,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
            watchProvidersJson: details.watchProviders as object,
            genres: {
              create: genreRecords.map((g) => ({ genreId: g.id })),
            },
          },
        });

    await this.logAction(adminUserId, 'IMPORT_TMDB_MOVIE', 'MOVIE', movie.id, { tmdbId, title: movie.title });
    return movie;
  },

  async updateMovie(
    adminUserId: string,
    id: string,
    data: Partial<{
      title: string;
      overview: string | null;
      tagline: string | null;
      posterPath: string | null;
      backdropPath: string | null;
      quality: string;
      trailerUrl: string | null;
      isFeatured: boolean;
      isTrending: boolean;
      status: ContentStatus;
    }>,
  ) {
    const movie = await prisma.movie.update({ where: { id }, data });
    await this.logAction(adminUserId, 'UPDATE_MOVIE', 'MOVIE', id, data as Record<string, unknown>);
    return movie;
  },

  async deleteMovie(adminUserId: string, id: string) {
    await prisma.movie.delete({ where: { id } });
    await this.logAction(adminUserId, 'DELETE_MOVIE', 'MOVIE', id);
    return { deleted: true };
  },

  async importTrendingFromTmdb(adminUserId: string) {
    const trending = await tmdbService.getList('trending_day', 1);
    if (!trending || trending.items.length === 0) {
      throw new BadRequestError('TMDB trending feed unavailable. Check TMDB credentials.');
    }
    const moviesToImport = trending.items.filter((i) => i.mediaType === 'MOVIE' && i.tmdbId).slice(0, 5);
    const imported: Array<{ id: string; title: string; tmdbId: number | null }> = [];
    for (const item of moviesToImport) {
      if (!item.tmdbId) continue;
      const m = await this.importMovieFromTmdb(adminUserId, item.tmdbId);
      imported.push({ id: m.id, title: m.title, tmdbId: m.tmdbId });
    }
    return { importedCount: imported.length, imported };
  },

  async listSeries(search?: string) {
    return prisma.tVSeries.findMany({
      where: search ? { title: { contains: search, mode: 'insensitive' } } : undefined,
      include: {
        genres: { include: { genre: true } },
        seasons: {
          orderBy: { seasonNumber: 'asc' },
          include: {
            episodes: {
              orderBy: { episodeNumber: 'asc' },
              include: { _count: { select: { streamingSources: true } } },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 80,
    });
  },

  async createSeries(
    adminUserId: string,
    data: {
      title: string;
      overview?: string | null;
      posterPath?: string | null;
      backdropPath?: string | null;
      firstAirDate?: string | null;
      quality?: string;
      originalLanguageCode?: string | null;
      isFeatured?: boolean;
      isTrending?: boolean;
      status?: ContentStatus;
    },
  ) {
    const series = await prisma.tVSeries.create({
      data: {
        title: data.title.trim(),
        slug: slugify(data.title, Date.now().toString().slice(-5)),
        overview: data.overview ?? null,
        posterPath: data.posterPath ?? null,
        backdropPath: data.backdropPath ?? null,
        firstAirDate: data.firstAirDate ? new Date(data.firstAirDate) : null,
        quality: data.quality ?? 'HD',
        originalLanguageCode: data.originalLanguageCode ?? null,
        isFeatured: Boolean(data.isFeatured),
        isTrending: Boolean(data.isTrending),
        status: data.status ?? 'PUBLISHED',
      },
    });
    await this.logAction(adminUserId, 'CREATE_SERIES', 'TV_SERIES', series.id, { title: series.title });
    return series;
  },

  async importSeriesFromTmdb(adminUserId: string, tmdbId: number) {
    const details = await tmdbService.getTvDetails(tmdbId);
    if (!details) {
      throw new BadRequestError(
        'Could not fetch TV series from TMDB. Check TMDB credentials or verify the TMDB ID.',
      );
    }

    if (details.originalLanguageCode) {
      await prisma.language.upsert({
        where: { code: details.originalLanguageCode },
        update: {},
        create: {
          code: details.originalLanguageCode,
          name: details.originalLanguageCode.toUpperCase(),
        },
      });
    }

    const existing = await prisma.tVSeries.findUnique({ where: { tmdbId } });
    const series = existing
      ? await prisma.tVSeries.update({
          where: { id: existing.id },
          data: {
            title: details.title,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            numberOfSeasons: details.numberOfSeasons,
            numberOfEpisodes: details.numberOfEpisodes,
            tmdbVoteAverage: details.tmdbVoteAverage,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
          },
        })
      : await prisma.tVSeries.create({
          data: {
            tmdbId,
            title: details.title,
            slug: slugify(details.title, tmdbId),
            originalTitle: details.originalTitle,
            tagline: details.tagline,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            firstAirDate: details.firstAirDate ? new Date(details.firstAirDate) : null,
            numberOfSeasons: details.numberOfSeasons,
            numberOfEpisodes: details.numberOfEpisodes,
            episodeRuntime: details.episodeRuntime,
            tmdbVoteAverage: details.tmdbVoteAverage,
            tmdbVoteCount: details.tmdbVoteCount,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            imdbId: details.imdbId,
            originalLanguageCode: details.originalLanguageCode,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
            watchProvidersJson: details.watchProviders as object,
          },
        });

    for (const s of details.seasons.slice(0, 10)) {
      const season = await prisma.season.upsert({
        where: {
          tvSeriesId_seasonNumber: { tvSeriesId: series.id, seasonNumber: s.seasonNumber },
        },
        update: {
          name: s.name,
          overview: s.overview,
          posterPath: s.posterPath,
          episodeCount: s.episodeCount,
        },
        create: {
          tvSeriesId: series.id,
          tmdbId: s.tmdbId,
          seasonNumber: s.seasonNumber,
          name: s.name,
          overview: s.overview,
          posterPath: s.posterPath,
          airDate: s.airDate ? new Date(s.airDate) : null,
          episodeCount: s.episodeCount,
        },
      });

      const seasonEpisodes = await tmdbService.getTvSeasonDetails(tmdbId, s.seasonNumber);
      if (seasonEpisodes) {
        for (const ep of seasonEpisodes.episodes) {
          await prisma.episode.upsert({
            where: {
              seasonId_episodeNumber: { seasonId: season.id, episodeNumber: ep.episodeNumber },
            },
            update: {
              title: ep.title,
              overview: ep.overview,
              stillPath: ep.stillPath,
              runtime: ep.runtime,
            },
            create: {
              tvSeriesId: series.id,
              seasonId: season.id,
              tmdbId: ep.tmdbId,
              seasonNumber: ep.seasonNumber,
              episodeNumber: ep.episodeNumber,
              title: ep.title,
              overview: ep.overview,
              stillPath: ep.stillPath,
              airDate: ep.airDate ? new Date(ep.airDate) : null,
              runtime: ep.runtime,
            },
          });
        }
      }
    }

    await this.logAction(adminUserId, 'IMPORT_TMDB_SERIES', 'TV_SERIES', series.id, { tmdbId, title: series.title });
    return series;
  },

  async createSeasonAndEpisode(
    adminUserId: string,
    seriesId: string,
    input: {
      seasonNumber: number;
      seasonName?: string;
      episodeNumber: number;
      episodeTitle: string;
      overview?: string | null;
      runtime?: number | null;
      stillPath?: string | null;
      introStartSeconds?: number | null;
      introEndSeconds?: number | null;
    },
  ) {
    const season = await prisma.season.upsert({
      where: {
        tvSeriesId_seasonNumber: { tvSeriesId: seriesId, seasonNumber: input.seasonNumber },
      },
      update: {},
      create: {
        tvSeriesId: seriesId,
        seasonNumber: input.seasonNumber,
        name: input.seasonName ?? `Season ${input.seasonNumber}`,
      },
    });

    const episode = await prisma.episode.upsert({
      where: {
        seasonId_episodeNumber: { seasonId: season.id, episodeNumber: input.episodeNumber },
      },
      update: {
        title: input.episodeTitle,
        overview: input.overview ?? null,
        runtime: input.runtime ?? null,
        stillPath: input.stillPath ?? null,
        introStartSeconds: input.introStartSeconds ?? null,
        introEndSeconds: input.introEndSeconds ?? null,
      },
      create: {
        tvSeriesId: seriesId,
        seasonId: season.id,
        seasonNumber: input.seasonNumber,
        episodeNumber: input.episodeNumber,
        title: input.episodeTitle,
        overview: input.overview ?? null,
        runtime: input.runtime ?? null,
        stillPath: input.stillPath ?? null,
        introStartSeconds: input.introStartSeconds ?? null,
        introEndSeconds: input.introEndSeconds ?? null,
      },
    });

    const epCount = await prisma.episode.count({ where: { seasonId: season.id } });
    await prisma.season.update({ where: { id: season.id }, data: { episodeCount: epCount } });
    const [totalSeasons, totalEpisodes] = await Promise.all([
      prisma.season.count({ where: { tvSeriesId: seriesId } }),
      prisma.episode.count({ where: { tvSeriesId: seriesId } }),
    ]);
    await prisma.tVSeries.update({
      where: { id: seriesId },
      data: { numberOfSeasons: totalSeasons, numberOfEpisodes: totalEpisodes },
    });

    await this.logAction(adminUserId, 'CREATE_EPISODE', 'EPISODE', episode.id, {
      seriesId,
      seasonNumber: input.seasonNumber,
      episodeNumber: input.episodeNumber,
    });
    return episode;
  },

  async deleteSeries(adminUserId: string, id: string) {
    await prisma.tVSeries.delete({ where: { id } });
    await this.logAction(adminUserId, 'DELETE_SERIES', 'TV_SERIES', id);
    return { deleted: true };
  },

  // --- Providers & Sources ---
  async listProviders() {
    return prisma.streamingProvider.findMany({
      include: { _count: { select: { sources: true } } },
      orderBy: [{ priority: 'asc' }, { name: 'asc' }],
    });
  },

  async createProvider(
    adminUserId: string,
    data: {
      key: string;
      name: string;
      description?: string | null;
      type: ProviderSourceType;
      baseUrl?: string | null;
      priority?: number;
      isEnabled?: boolean;
      isConfigured?: boolean;
    },
  ) {
    const existing = await prisma.streamingProvider.findUnique({ where: { key: data.key } });
    if (existing) throw new ConflictError(`Provider key "${data.key}" already exists`);

    const isConfigured = Boolean(data.isConfigured || (data.baseUrl && data.baseUrl.trim().length > 0));
    const provider = await prisma.streamingProvider.create({
      data: {
        key: data.key.trim().toLowerCase(),
        name: data.name.trim(),
        description: data.description ?? null,
        type: data.type,
        baseUrl: data.baseUrl ?? null,
        priority: data.priority ?? 50,
        isEnabled: data.isEnabled ?? isConfigured,
        isConfigured,
        healthStatus: isConfigured ? 'CONFIGURED' : 'UNKNOWN',
      },
    });
    await this.logAction(adminUserId, 'CREATE_PROVIDER', 'PROVIDER', provider.id, { key: provider.key });
    return provider;
  },

  async updateProvider(
    adminUserId: string,
    id: string,
    data: Partial<{
      name: string;
      description: string | null;
      type: ProviderSourceType;
      baseUrl: string | null;
      priority: number;
      isEnabled: boolean;
      isConfigured: boolean;
      healthStatus: HealthStatus;
    }>,
  ) {
    const provider = await prisma.streamingProvider.update({ where: { id }, data });
    await this.logAction(adminUserId, 'UPDATE_PROVIDER', 'PROVIDER', id, data as Record<string, unknown>);
    return provider;
  },

  async deleteProvider(adminUserId: string, id: string) {
    const provider = await prisma.streamingProvider.findUnique({ where: { id } });
    if (!provider) throw new NotFoundError('Provider not found');
    providerRegistry.unregister(provider.key);
    await prisma.streamingProvider.delete({ where: { id } });
    await this.logAction(adminUserId, 'DELETE_PROVIDER', 'PROVIDER', id, { key: provider.key });
    return { deleted: true };
  },

  async listSources(filters?: { movieId?: string; episodeId?: string; providerId?: string }) {
    return prisma.streamingSource.findMany({
      where: {
        ...(filters?.movieId ? { movieId: filters.movieId } : {}),
        ...(filters?.episodeId ? { episodeId: filters.episodeId } : {}),
        ...(filters?.providerId ? { providerId: filters.providerId } : {}),
      },
      include: {
        provider: { select: { id: true, key: true, name: true, priority: true } },
        movie: { select: { id: true, title: true } },
        episode: { select: { id: true, title: true, seasonNumber: true, episodeNumber: true } },
        subtitles: true,
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
  },

  async assignSource(
    adminUserId: string,
    data: {
      providerId: string;
      movieId?: string | null;
      episodeId?: string | null;
      label: string;
      sourceType: SourceMediaType;
      mediaUrl: string;
      quality?: string;
      languageCode?: string;
      isPrimary?: boolean;
      isEnabled?: boolean;
      subtitles?: Array<{ languageCode: string; label: string; format?: 'VTT' | 'SRT'; url: string; isDefault?: boolean }>;
    },
  ) {
    if (!data.movieId && !data.episodeId) {
      throw new BadRequestError('Either movieId or episodeId is required');
    }

    const provider = await prisma.streamingProvider.findUnique({ where: { id: data.providerId } });
    if (!provider) throw new NotFoundError('Streaming provider not found');

    const adapter = providerRegistry.getAdapter(provider.key);
    const valid = adapter.validateMediaUrl(data.mediaUrl, data.sourceType);
    if (!valid.valid) {
      throw new BadRequestError(valid.reason ?? 'Invalid media URL');
    }

    // Mark provider as configured once an authorized source is attached
    if (!provider.isConfigured || !provider.isEnabled) {
      await prisma.streamingProvider.update({
        where: { id: provider.id },
        data: {
          isConfigured: true,
          isEnabled: true,
          healthStatus: provider.healthStatus === 'UNKNOWN' ? 'CONFIGURED' : provider.healthStatus,
        },
      });
    }

    const source = await prisma.streamingSource.create({
      data: {
        providerId: data.providerId,
        movieId: data.movieId ?? null,
        episodeId: data.episodeId ?? null,
        label: data.label.trim(),
        sourceType: data.sourceType,
        mediaUrl: data.mediaUrl.trim(),
        quality: data.quality ?? 'AUTO',
        languageCode: data.languageCode ?? 'en',
        isPrimary: Boolean(data.isPrimary),
        isEnabled: data.isEnabled ?? true,
        verificationState: data.sourceType === 'IFRAME' ? 'UNKNOWN' : 'CONFIGURED',
        ...(data.subtitles && data.subtitles.length > 0
          ? {
              subtitles: {
                create: data.subtitles.map((s) => ({
                  movieId: data.movieId ?? null,
                  episodeId: data.episodeId ?? null,
                  languageCode: s.languageCode,
                  label: s.label,
                  format: s.format ?? 'VTT',
                  url: s.url,
                  isDefault: Boolean(s.isDefault),
                })),
              },
            }
          : {}),
      },
      include: { provider: true, subtitles: true },
    });

    await this.logAction(adminUserId, 'ASSIGN_STREAMING_SOURCE', 'STREAMING_SOURCE', source.id, {
      providerId: data.providerId,
      movieId: data.movieId,
      episodeId: data.episodeId,
    });
    return source;
  },

  async deleteSource(adminUserId: string, id: string) {
    await prisma.streamingSource.delete({ where: { id } });
    await this.logAction(adminUserId, 'DELETE_STREAMING_SOURCE', 'STREAMING_SOURCE', id);
    return { deleted: true };
  },

  // --- Users & Logs & Settings ---
  async listUsers(search?: string) {
    return prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { username: { contains: search, mode: 'insensitive' } },
              { displayName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isEmailVerified: true,
        isSuspended: true,
        lastActiveAt: true,
        createdAt: true,
        role: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async updateUserStatus(
    adminUserId: string,
    targetUserId: string,
    updates: { role?: 'USER' | 'ADMIN'; isSuspended?: boolean },
  ) {
    const data: Record<string, unknown> = {};
    if (updates.isSuspended !== undefined) {
      data.isSuspended = updates.isSuspended;
      if (updates.isSuspended) {
        await prisma.session.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
    if (updates.role) {
      const roleRec = await prisma.role.upsert({
        where: { name: updates.role },
        update: {},
        create: { name: updates.role },
      });
      data.roleId = roleRec.id;
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data,
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        isSuspended: true,
        role: { select: { name: true } },
      },
    });
    await this.logAction(adminUserId, 'UPDATE_USER', 'USER', targetUserId, updates as Record<string, unknown>);
    return updated;
  },

  async getAdminLogs() {
    return prisma.adminLog.findMany({
      include: { adminUser: { select: { username: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async upsertGenre(adminUserId: string, name: string, mediaType = 'BOTH') {
    const slug = slugify(name);
    const genre = await prisma.genre.upsert({
      where: { slug },
      update: { name, mediaType },
      create: { name, slug, mediaType },
    });
    await this.logAction(adminUserId, 'UPSERT_GENRE', 'GENRE', genre.id, { name });
    return genre;
  },

  async upsertLanguage(adminUserId: string, code: string, name: string, isFeatured = true) {
    const lang = await prisma.language.upsert({
      where: { code: code.toLowerCase() },
      update: { name, isFeatured },
      create: { code: code.toLowerCase(), name, isFeatured },
    });
    await this.logAction(adminUserId, 'UPSERT_LANGUAGE', 'LANGUAGE', lang.id, { code, name });
    return lang;
  },

  async updateSettings(
    adminUserId: string,
    data: Partial<{
      siteName: string;
      logoUrl: string | null;
      faviconUrl: string | null;
      themeAccent: string;
      defaultLanguage: string;
      maintenanceMode: boolean;
      homepageSectionsJson: unknown;
    }>,
  ) {
    const updated = await prisma.applicationSetting.upsert({
      where: { key: 'default' },
      update: data as object,
      create: {
        key: 'default',
        siteName: data.siteName ?? 'ReelBay',
        logoUrl: data.logoUrl ?? null,
        faviconUrl: data.faviconUrl ?? null,
        themeAccent: data.themeAccent ?? '#A3FF12',
        defaultLanguage: data.defaultLanguage ?? 'en',
        maintenanceMode: Boolean(data.maintenanceMode),
        homepageSectionsJson: (data.homepageSectionsJson as object) ?? undefined,
      },
    });
    await this.logAction(adminUserId, 'UPDATE_SETTINGS', 'SETTINGS', updated.id);
    return updated;
  },
};
