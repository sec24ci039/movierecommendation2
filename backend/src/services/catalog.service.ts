import type { MediaCardDTO, MediaType, PaginatedResult } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import { NotFoundError } from '../utils/errors.js';
import { providerService } from './provider.service.js';
import { tmdbService } from './tmdb.service.js';

function mapMovieToCard(m: {
  id: string;
  tmdbId: number | null;
  title: string;
  slug: string;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: Date | null;
  runtime: number | null;
  tmdbVoteAverage: number;
  ratingAvg: number;
  quality: string;
  originalLanguageCode: string | null;
  genres?: Array<{ genre: { name: string } }>;
}): MediaCardDTO {
  const year = m.releaseDate ? m.releaseDate.getUTCFullYear() : null;
  return {
    id: m.id,
    tmdbId: m.tmdbId,
    mediaType: 'MOVIE',
    title: m.title,
    slug: m.slug,
    overview: m.overview,
    posterPath: m.posterPath,
    backdropPath: m.backdropPath,
    releaseDate: m.releaseDate ? m.releaseDate.toISOString().slice(0, 10) : null,
    year,
    runtime: m.runtime,
    rating: Number((m.ratingAvg > 0 ? m.ratingAvg : m.tmdbVoteAverage).toFixed(1)),
    quality: m.quality,
    languageCode: m.originalLanguageCode,
    genres: (m.genres ?? []).map((g) => g.genre.name),
    isLocalCatalog: true,
  };
}

function mapSeriesToCard(s: {
  id: string;
  tmdbId: number | null;
  title: string;
  slug: string;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  firstAirDate: Date | null;
  episodeRuntime: number | null;
  tmdbVoteAverage: number;
  ratingAvg: number;
  quality: string;
  originalLanguageCode: string | null;
  numberOfEpisodes: number;
  genres?: Array<{ genre: { name: string } }>;
}): MediaCardDTO {
  const year = s.firstAirDate ? s.firstAirDate.getUTCFullYear() : null;
  return {
    id: s.id,
    tmdbId: s.tmdbId,
    mediaType: 'TV',
    title: s.title,
    slug: s.slug,
    overview: s.overview,
    posterPath: s.posterPath,
    backdropPath: s.backdropPath,
    releaseDate: s.firstAirDate ? s.firstAirDate.toISOString().slice(0, 10) : null,
    year,
    runtime: s.episodeRuntime,
    rating: Number((s.ratingAvg > 0 ? s.ratingAvg : s.tmdbVoteAverage).toFixed(1)),
    quality: s.quality,
    languageCode: s.originalLanguageCode,
    genres: (s.genres ?? []).map((g) => g.genre.name),
    episodeCount: s.numberOfEpisodes,
    isLocalCatalog: true,
  };
}

function mergeCards(local: MediaCardDTO[], remote: MediaCardDTO[]): MediaCardDTO[] {
  const seenTmdb = new Set(local.map((c) => `${c.mediaType}:${c.tmdbId}`).filter((k) => !k.endsWith(':null')));
  const combined = [...local];
  for (const r of remote) {
    const key = `${r.mediaType}:${r.tmdbId}`;
    if (!r.tmdbId || !seenTmdb.has(key)) {
      combined.push(r);
      if (r.tmdbId) seenTmdb.add(key);
    }
  }
  return combined;
}

export const catalogService = {
  async getPublicSettings() {
    const settings = await prisma.applicationSetting.findUnique({ where: { key: 'default' } });
    return (
      settings ?? {
        key: 'default',
        siteName: 'ReelBay',
        logoUrl: null,
        faviconUrl: null,
        themeAccent: '#A3FF12',
        defaultLanguage: 'en',
        maintenanceMode: false,
        homepageSectionsJson: null,
      }
    );
  },

  async getTaxonomies() {
    const [genres, languages, countries] = await Promise.all([
      prisma.genre.findMany({ orderBy: { name: 'asc' } }),
      prisma.language.findMany({ orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }] }),
      prisma.country.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return { genres, languages, countries };
  },

  async getHomeFeed(signal?: AbortSignal) {
    const [
      featuredMovies,
      featuredSeries,
      trendingMovies,
      trendingSeries,
      latestMovies,
      latestSeries,
      tamilLocal,
      hindiLocal,
      koreanLocal,
      animeLocal,
    ] = await Promise.all([
      prisma.movie.findMany({
        where: { status: 'PUBLISHED', isFeatured: true },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 6,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED', isFeatured: true },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 4,
      }),
      prisma.movie.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: [{ isTrending: 'desc' }, { popularity: 'desc' }],
        take: 14,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: [{ isTrending: 'desc' }, { popularity: 'desc' }],
        take: 14,
      }),
      prisma.movie.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
        take: 14,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: [{ firstAirDate: 'desc' }, { createdAt: 'desc' }],
        take: 14,
      }),
      prisma.movie.findMany({
        where: { status: 'PUBLISHED', originalLanguageCode: 'ta' },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 12,
      }),
      prisma.movie.findMany({
        where: { status: 'PUBLISHED', originalLanguageCode: 'hi' },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 12,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED', originalLanguageCode: 'ko' },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 12,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED', originalLanguageCode: 'ja' },
        include: { genres: { include: { genre: true } } },
        orderBy: { popularity: 'desc' },
        take: 12,
      }),
    ]);

    const [
      tmdbTrending,
      tmdbPopularMovies,
      tmdbNowPlaying,
      tmdbTopMovies,
      tmdbPopularTv,
      tmdbTamil,
      tmdbHindi,
      tmdbKorean,
      tmdbAnime,
    ] = await Promise.all([
      tmdbService.getList('trending_day', 1, signal),
      tmdbService.getList('popular_movies', 1, signal),
      tmdbService.getList('now_playing_movies', 1, signal),
      tmdbService.getList('top_rated_movies', 1, signal),
      tmdbService.getList('popular_tv', 1, signal),
      tmdbService.getList('tamil_movies', 1, signal),
      tmdbService.getList('hindi_movies', 1, signal),
      tmdbService.getList('korean_dramas', 1, signal),
      tmdbService.getList('anime', 1, signal),
    ]);

    const hero = mergeCards(
      tmdbTrending?.items.slice(0, 6) ?? [],
      [...featuredMovies.map(mapMovieToCard), ...featuredSeries.map(mapSeriesToCard)],
    ).slice(0, 8);

    const trending = mergeCards(
      tmdbTrending?.items ?? [],
      [...trendingMovies.map(mapMovieToCard), ...trendingSeries.map(mapSeriesToCard)],
    ).slice(0, 18);

    const top10Movies = mergeCards(
      tmdbTopMovies?.items ?? [],
      trendingMovies.map(mapMovieToCard),
    ).slice(0, 10);

    const latestReleases = mergeCards(
      tmdbNowPlaying?.items ?? tmdbPopularMovies?.items ?? [],
      latestMovies.map(mapMovieToCard),
    ).slice(0, 16);

    const popularSeries = mergeCards(
      tmdbPopularTv?.items ?? [],
      latestSeries.map(mapSeriesToCard),
    ).slice(0, 16);

    const tamilCinema = mergeCards(
      tmdbTamil?.items ?? [],
      tamilLocal.map(mapMovieToCard),
    ).slice(0, 16);

    const hindiCinema = mergeCards(
      tmdbHindi?.items ?? [],
      hindiLocal.map(mapMovieToCard),
    ).slice(0, 16);

    const koreanDramas = mergeCards(
      tmdbKorean?.items ?? [],
      koreanLocal.map(mapSeriesToCard),
    ).slice(0, 16);

    const anime = mergeCards(
      tmdbAnime?.items ?? [],
      animeLocal.map(mapSeriesToCard),
    ).slice(0, 16);

    const recommended = mergeCards(
      tmdbPopularMovies?.items ?? [],
      [...trendingMovies.slice(0, 6).map(mapMovieToCard), ...trendingSeries.slice(0, 6).map(mapSeriesToCard)],
    ).slice(0, 16);

    return {
      tmdb: tmdbService.getStatus(),
      hero,
      trending,
      top10Movies,
      latestReleases,
      popularSeries,
      tamilCinema,
      hindiCinema,
      koreanDramas,
      anime,
      recommended,
    };
  },

  async browseCatalog(
    filters: {
      type?: 'ALL' | MediaType;
      genre?: string;
      language?: string;
      country?: string;
      year?: number;
      minRating?: number;
      sort?: 'popular' | 'latest' | 'top_rated' | 'trending';
      q?: string;
      kidsSafe?: boolean;
      page?: number;
      limit?: number;
    },
    userId?: string,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MediaCardDTO>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(40, Math.max(1, filters.limit ?? 24));
    const q = filters.q?.trim();

    const movieWhere: Record<string, unknown> = { status: 'PUBLISHED' };
    const tvWhere: Record<string, unknown> = { status: 'PUBLISHED' };

    if (q) {
      movieWhere.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { overview: { contains: q, mode: 'insensitive' } },
      ];
      tvWhere.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { overview: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (filters.language) {
      movieWhere.originalLanguageCode = filters.language.toLowerCase();
      tvWhere.originalLanguageCode = filters.language.toLowerCase();
    }

    if (filters.country) {
      movieWhere.countryCode = filters.country.toUpperCase();
      tvWhere.countryCode = filters.country.toUpperCase();
    }

    if (filters.minRating && filters.minRating > 0) {
      movieWhere.tmdbVoteAverage = { gte: filters.minRating };
      tvWhere.tmdbVoteAverage = { gte: filters.minRating };
    }

    if (filters.year) {
      const start = new Date(Date.UTC(filters.year, 0, 1));
      const end = new Date(Date.UTC(filters.year + 1, 0, 1));
      movieWhere.releaseDate = { gte: start, lt: end };
      tvWhere.firstAirDate = { gte: start, lt: end };
    }

    if (filters.genre) {
      const gTerm = filters.genre.toLowerCase();
      movieWhere.genres = {
        some: {
          genre: {
            OR: [{ slug: gTerm }, { id: filters.genre }, { name: { equals: filters.genre, mode: 'insensitive' } }],
          },
        },
      };
      tvWhere.genres = {
        some: {
          genre: {
            OR: [{ slug: gTerm }, { id: filters.genre }, { name: { equals: filters.genre, mode: 'insensitive' } }],
          },
        },
      };
    }

    const movieOrderBy =
      filters.sort === 'latest'
        ? [{ releaseDate: 'desc' as const }]
        : filters.sort === 'top_rated'
          ? [{ tmdbVoteAverage: 'desc' as const }]
          : filters.sort === 'trending'
            ? [{ isTrending: 'desc' as const }, { popularity: 'desc' as const }]
            : [{ popularity: 'desc' as const }];

    const tvOrderBy =
      filters.sort === 'latest'
        ? [{ firstAirDate: 'desc' as const }]
        : filters.sort === 'top_rated'
          ? [{ tmdbVoteAverage: 'desc' as const }]
          : filters.sort === 'trending'
            ? [{ isTrending: 'desc' as const }, { popularity: 'desc' as const }]
            : [{ popularity: 'desc' as const }];

    const includeMovies = !filters.type || filters.type === 'ALL' || filters.type === 'MOVIE';
    const includeTv = !filters.type || filters.type === 'ALL' || filters.type === 'TV';

    const [localMovies, localSeries] = await Promise.all([
      includeMovies
        ? prisma.movie.findMany({
            where: movieWhere,
            include: { genres: { include: { genre: true } } },
            orderBy: movieOrderBy,
            take: 100,
          })
        : Promise.resolve([]),
      includeTv
        ? prisma.tVSeries.findMany({
            where: tvWhere,
            include: { genres: { include: { genre: true } } },
            orderBy: tvOrderBy,
            take: 100,
          })
        : Promise.resolve([]),
    ]);

    let merged: MediaCardDTO[] = [
      ...localMovies.map(mapMovieToCard),
      ...localSeries.map(mapSeriesToCard),
    ];

    // Augment with TMDB results if TMDB is configured
    let remoteTotalResults = 0;
    let remoteTotalPages = 1;
    if (q) {
      const tmdbSearch = await tmdbService.searchMulti(q, page, signal);
      if (tmdbSearch) {
        const filteredRemote =
          filters.type === 'MOVIE'
            ? tmdbSearch.items.filter((i) => i.mediaType === 'MOVIE')
            : filters.type === 'TV'
              ? tmdbSearch.items.filter((i) => i.mediaType === 'TV')
              : tmdbSearch.items;
        merged = mergeCards(merged, filteredRemote);
        remoteTotalResults = tmdbSearch.totalResults;
        remoteTotalPages = tmdbSearch.totalPages;
      }
    } else {
      const genreObj = filters.genre
        ? await prisma.genre.findFirst({
            where: {
              OR: [
                { slug: filters.genre.toLowerCase() },
                { id: filters.genre },
                { name: { equals: filters.genre, mode: 'insensitive' } },
              ],
            },
          })
        : null;
      const tmdbSort =
        filters.sort === 'latest'
          ? 'primary_release_date.desc'
          : filters.sort === 'top_rated'
            ? 'vote_average.desc'
            : 'popularity.desc';

      const targetType: MediaType = filters.type === 'TV' ? 'TV' : 'MOVIE';
      const tmdbDiscover = await tmdbService.discover(
        {
          mediaType: targetType,
          genreTmdbId: genreObj?.tmdbId ?? undefined,
          language: filters.language,
          country: filters.country,
          year: filters.year,
          minRating: filters.minRating,
          sortBy: tmdbSort,
          kidsSafe: filters.kidsSafe,
          page,
        },
        signal,
      );
      if (tmdbDiscover) {
        merged = mergeCards(tmdbDiscover.items, merged);
        remoteTotalResults = tmdbDiscover.totalResults;
        remoteTotalPages = tmdbDiscover.totalPages;
      }
    }

    if (q && page === 1) {
      prisma.searchHistory
        .create({
          data: {
            userId: userId ?? null,
            query: q,
            resultsCount: merged.length,
          },
        })
        .catch(() => undefined);
    }

    const totalResults = Math.max(merged.length, remoteTotalResults);
    const totalPages = Math.max(1, Math.ceil(merged.length / limit), remoteTotalPages);
    const startIdx = page === 1 || remoteTotalResults === 0 ? (page - 1) * limit : 0;
    const pageItems = merged.slice(startIdx, startIdx + limit);

    return {
      items: pageItems,
      page,
      totalPages,
      totalResults,
    };
  },

  async autocomplete(query: string, signal?: AbortSignal) {
    const q = query.trim();
    if (!q) return [];

    const [movies, series, tmdb] = await Promise.all([
      prisma.movie.findMany({
        where: { status: 'PUBLISHED', title: { contains: q, mode: 'insensitive' } },
        include: { genres: { include: { genre: true } } },
        take: 5,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED', title: { contains: q, mode: 'insensitive' } },
        include: { genres: { include: { genre: true } } },
        take: 5,
      }),
      tmdbService.searchMulti(q, 1, signal),
    ]);

    return mergeCards(
      [...movies.map(mapMovieToCard), ...series.map(mapSeriesToCard)],
      tmdb?.items.slice(0, 6) ?? [],
    ).slice(0, 8);
  },

  async getMovieDetail(idOrSlug: string, signal?: AbortSignal) {
    const tmdbMatch = idOrSlug.match(/^tmdb-movie-(\d+)$/);
    const numericId = /^\d+$/.test(idOrSlug) ? Number(idOrSlug) : tmdbMatch ? Number(tmdbMatch[1]) : null;

    const localMovie = await prisma.movie.findFirst({
      where: {
        OR: [
          { id: idOrSlug },
          { slug: idOrSlug },
          ...(numericId ? [{ tmdbId: numericId }] : []),
        ],
      },
      include: {
        genres: { include: { genre: true } },
        language: true,
        country: true,
        reviews: {
          where: { isHidden: false },
          include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
      },
    });

    if (localMovie) {
      const [sources, tmdbExtra, relatedMovies] = await Promise.all([
        providerService.getPlaybackSourcesForMovie(localMovie.id),
        localMovie.tmdbId ? tmdbService.getMovieDetails(localMovie.tmdbId, signal) : Promise.resolve(null),
        prisma.movie.findMany({
          where: {
            status: 'PUBLISHED',
            id: { not: localMovie.id },
          },
          include: { genres: { include: { genre: true } } },
          orderBy: { popularity: 'desc' },
          take: 12,
        }),
      ]);

      return {
        id: localMovie.id,
        tmdbId: localMovie.tmdbId,
        mediaType: 'MOVIE' as const,
        title: localMovie.title,
        slug: localMovie.slug,
        originalTitle: localMovie.originalTitle,
        tagline: localMovie.tagline ?? tmdbExtra?.tagline ?? null,
        overview: localMovie.overview ?? tmdbExtra?.overview ?? null,
        posterPath: localMovie.posterPath ?? tmdbExtra?.posterPath ?? null,
        backdropPath: localMovie.backdropPath ?? tmdbExtra?.backdropPath ?? null,
        releaseDate: localMovie.releaseDate
          ? localMovie.releaseDate.toISOString().slice(0, 10)
          : tmdbExtra?.releaseDate ?? null,
        runtime: localMovie.runtime ?? tmdbExtra?.runtime ?? null,
        rating: localMovie.ratingAvg > 0 ? localMovie.ratingAvg : localMovie.tmdbVoteAverage,
        ratingCount: localMovie.ratingCount || localMovie.tmdbVoteCount,
        quality: localMovie.quality,
        language: localMovie.language ?? (localMovie.originalLanguageCode ? { code: localMovie.originalLanguageCode, name: localMovie.originalLanguageCode.toUpperCase() } : null),
        country: localMovie.country,
        trailerUrl: localMovie.trailerUrl ?? tmdbExtra?.trailerUrl ?? null,
        trailerKey: tmdbExtra?.trailerKey ?? null,
        trailers: tmdbExtra?.trailers ?? [],
        imdbId: localMovie.imdbId ?? tmdbExtra?.imdbId ?? null,
        genres: localMovie.genres.map((g) => g.genre),
        cast: (localMovie.castJson as unknown[]) ?? tmdbExtra?.cast ?? [],
        crew: (localMovie.crewJson as unknown[]) ?? tmdbExtra?.crew ?? [],
        watchProviders: localMovie.watchProvidersJson ?? tmdbExtra?.watchProviders ?? {},
        recommendations: tmdbExtra?.recommendations ?? relatedMovies.map(mapMovieToCard),
        similar: tmdbExtra?.similar ?? relatedMovies.map(mapMovieToCard),
        streamingSources: sources,
        reviews: localMovie.reviews,
        isLocalCatalog: true,
      };
    }

    if (numericId) {
      const tmdbMovie = await tmdbService.getMovieDetails(numericId, signal);
      if (tmdbMovie) {
        return {
          id: `tmdb-movie-${tmdbMovie.tmdbId}`,
          tmdbId: tmdbMovie.tmdbId,
          mediaType: 'MOVIE' as const,
          title: tmdbMovie.title,
          slug: `tmdb-movie-${tmdbMovie.tmdbId}`,
          originalTitle: tmdbMovie.originalTitle,
          tagline: tmdbMovie.tagline,
          overview: tmdbMovie.overview,
          posterPath: tmdbMovie.posterPath,
          backdropPath: tmdbMovie.backdropPath,
          releaseDate: tmdbMovie.releaseDate,
          runtime: tmdbMovie.runtime,
          rating: tmdbMovie.tmdbVoteAverage,
          ratingCount: tmdbMovie.tmdbVoteCount,
          quality: 'HD',
          language: tmdbMovie.originalLanguageCode
            ? { code: tmdbMovie.originalLanguageCode, name: tmdbMovie.originalLanguageCode.toUpperCase() }
            : null,
          country: tmdbMovie.countries[0] ?? null,
          trailerUrl: tmdbMovie.trailerUrl,
          trailerKey: tmdbMovie.trailerKey,
          trailers: tmdbMovie.trailers,
          imdbId: tmdbMovie.imdbId,
          genres: tmdbMovie.genres.map((g) => ({ id: String(g.tmdbId), tmdbId: g.tmdbId, name: g.name, slug: g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })),
          cast: tmdbMovie.cast,
          crew: tmdbMovie.crew,
          watchProviders: tmdbMovie.watchProviders,
          recommendations: tmdbMovie.recommendations,
          similar: tmdbMovie.similar,
          streamingSources: [],
          reviews: [],
          isLocalCatalog: false,
        };
      }
    }

    throw new NotFoundError('Movie not found');
  },

  async getTvDetail(idOrSlug: string, signal?: AbortSignal) {
    const tmdbMatch = idOrSlug.match(/^tmdb-tv-(\d+)$/);
    const numericId = /^\d+$/.test(idOrSlug) ? Number(idOrSlug) : tmdbMatch ? Number(tmdbMatch[1]) : null;

    const localSeries = await prisma.tVSeries.findFirst({
      where: {
        OR: [
          { id: idOrSlug },
          { slug: idOrSlug },
          ...(numericId ? [{ tmdbId: numericId }] : []),
        ],
      },
      include: {
        genres: { include: { genre: true } },
        language: true,
        country: true,
        seasons: {
          orderBy: { seasonNumber: 'asc' },
          include: {
            episodes: {
              orderBy: { episodeNumber: 'asc' },
            },
          },
        },
        reviews: {
          where: { isHidden: false },
          include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
      },
    });

    if (localSeries) {
      const [tmdbExtra, relatedSeries] = await Promise.all([
        localSeries.tmdbId ? tmdbService.getTvDetails(localSeries.tmdbId, signal) : Promise.resolve(null),
        prisma.tVSeries.findMany({
          where: { status: 'PUBLISHED', id: { not: localSeries.id } },
          include: { genres: { include: { genre: true } } },
          orderBy: { popularity: 'desc' },
          take: 12,
        }),
      ]);

      return {
        id: localSeries.id,
        tmdbId: localSeries.tmdbId,
        mediaType: 'TV' as const,
        title: localSeries.title,
        slug: localSeries.slug,
        originalTitle: localSeries.originalTitle,
        tagline: localSeries.tagline ?? tmdbExtra?.tagline ?? null,
        overview: localSeries.overview ?? tmdbExtra?.overview ?? null,
        posterPath: localSeries.posterPath ?? tmdbExtra?.posterPath ?? null,
        backdropPath: localSeries.backdropPath ?? tmdbExtra?.backdropPath ?? null,
        firstAirDate: localSeries.firstAirDate
          ? localSeries.firstAirDate.toISOString().slice(0, 10)
          : tmdbExtra?.firstAirDate ?? null,
        numberOfSeasons: localSeries.numberOfSeasons,
        numberOfEpisodes: localSeries.numberOfEpisodes,
        episodeRuntime: localSeries.episodeRuntime ?? tmdbExtra?.episodeRuntime ?? null,
        rating: localSeries.ratingAvg > 0 ? localSeries.ratingAvg : localSeries.tmdbVoteAverage,
        ratingCount: localSeries.ratingCount || localSeries.tmdbVoteCount,
        quality: localSeries.quality,
        language: localSeries.language,
        country: localSeries.country,
        trailerUrl: localSeries.trailerUrl ?? tmdbExtra?.trailerUrl ?? null,
        trailerKey: tmdbExtra?.trailerKey ?? null,
        trailers: tmdbExtra?.trailers ?? [],
        imdbId: localSeries.imdbId ?? tmdbExtra?.imdbId ?? null,
        genres: localSeries.genres.map((g) => g.genre),
        seasons:
          localSeries.seasons.length > 0
            ? localSeries.seasons
            : (tmdbExtra?.seasons.map((s) => ({
                ...s,
                id: `tmdb-season-${localSeries.tmdbId}-${s.seasonNumber}`,
                episodes: [],
              })) ?? []),
        cast: (localSeries.castJson as unknown[]) ?? tmdbExtra?.cast ?? [],
        crew: (localSeries.crewJson as unknown[]) ?? tmdbExtra?.crew ?? [],
        watchProviders: localSeries.watchProvidersJson ?? tmdbExtra?.watchProviders ?? {},
        recommendations: tmdbExtra?.recommendations ?? relatedSeries.map(mapSeriesToCard),
        similar: tmdbExtra?.similar ?? relatedSeries.map(mapSeriesToCard),
        reviews: localSeries.reviews,
        isLocalCatalog: true,
      };
    }

    if (numericId) {
      const tmdbTv = await tmdbService.getTvDetails(numericId, signal);
      if (tmdbTv) {
        return {
          id: `tmdb-tv-${tmdbTv.tmdbId}`,
          tmdbId: tmdbTv.tmdbId,
          mediaType: 'TV' as const,
          title: tmdbTv.title,
          slug: `tmdb-tv-${tmdbTv.tmdbId}`,
          originalTitle: tmdbTv.originalTitle,
          tagline: tmdbTv.tagline,
          overview: tmdbTv.overview,
          posterPath: tmdbTv.posterPath,
          backdropPath: tmdbTv.backdropPath,
          firstAirDate: tmdbTv.firstAirDate,
          numberOfSeasons: tmdbTv.numberOfSeasons,
          numberOfEpisodes: tmdbTv.numberOfEpisodes,
          episodeRuntime: tmdbTv.episodeRuntime,
          rating: tmdbTv.tmdbVoteAverage,
          ratingCount: tmdbTv.tmdbVoteCount,
          quality: 'HD',
          language: tmdbTv.originalLanguageCode
            ? { code: tmdbTv.originalLanguageCode, name: tmdbTv.originalLanguageCode.toUpperCase() }
            : null,
          country: tmdbTv.countries[0] ?? null,
          trailerUrl: tmdbTv.trailerUrl,
          trailerKey: tmdbTv.trailerKey,
          trailers: tmdbTv.trailers,
          imdbId: tmdbTv.imdbId,
          genres: tmdbTv.genres.map((g) => ({ id: String(g.tmdbId), tmdbId: g.tmdbId, name: g.name, slug: g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })),
          seasons: tmdbTv.seasons.map((s) => ({ ...s, id: `tmdb-season-${tmdbTv.tmdbId}-${s.seasonNumber}`, episodes: [] })),
          cast: tmdbTv.cast,
          crew: tmdbTv.crew,
          watchProviders: tmdbTv.watchProviders,
          recommendations: tmdbTv.recommendations,
          similar: tmdbTv.similar,
          reviews: [],
          isLocalCatalog: false,
        };
      }
    }

    throw new NotFoundError('TV series not found');
  },

  async getTvSeasonWithEpisodeSources(
    idOrSlug: string,
    seasonNumber: number,
    episodeNumber?: number,
    signal?: AbortSignal,
  ) {
    const seriesDetail = await this.getTvDetail(idOrSlug, signal);

    if (seriesDetail.isLocalCatalog) {
      const season = await prisma.season.findUnique({
        where: {
          tvSeriesId_seasonNumber: {
            tvSeriesId: seriesDetail.id,
            seasonNumber,
          },
        },
        include: {
          episodes: { orderBy: { episodeNumber: 'asc' } },
        },
      });

      if (season) {
        const targetEp =
          season.episodes.find((e) => e.episodeNumber === (episodeNumber ?? 1)) ?? season.episodes[0];
        const streamingSources = targetEp
          ? await providerService.getPlaybackSourcesForEpisode(targetEp.id)
          : [];

        return {
          series: seriesDetail,
          season,
          episodes: season.episodes,
          currentEpisode: targetEp ?? null,
          streamingSources,
        };
      }
    }

    if (seriesDetail.tmdbId) {
      const tmdbSeason = await tmdbService.getTvSeasonDetails(seriesDetail.tmdbId, seasonNumber, signal);
      if (tmdbSeason) {
        const episodes = tmdbSeason.episodes.map((ep) => ({
          ...ep,
          id: `tmdb-ep-${seriesDetail.tmdbId}-s${seasonNumber}e${ep.episodeNumber}`,
        }));
        const targetEp =
          episodes.find((e) => e.episodeNumber === (episodeNumber ?? 1)) ?? episodes[0] ?? null;
        return {
          series: seriesDetail,
          season: {
            id: `tmdb-season-${seriesDetail.tmdbId}-${seasonNumber}`,
            seasonNumber: tmdbSeason.seasonNumber,
            name: tmdbSeason.name,
            overview: tmdbSeason.overview,
            posterPath: tmdbSeason.posterPath,
            episodeCount: episodes.length,
          },
          episodes,
          currentEpisode: targetEp,
          streamingSources: [],
        };
      }
    }

    throw new NotFoundError('Season not found');
  },

  async addReview(
    userId: string,
    input: {
      mediaType: MediaType;
      targetId: string;
      content: string;
      isSpoiler?: boolean;
      score?: number;
    },
  ) {
    let resolvedTargetId = input.targetId;
    const tmdbMovieMatch = input.targetId.match(/^tmdb-movie-(\d+)$/);
    const tmdbTvMatch = input.targetId.match(/^tmdb-tv-(\d+)$/);

    if (input.mediaType === 'MOVIE' && tmdbMovieMatch) {
      const tmdbId = Number(tmdbMovieMatch[1]);
      let movie = await prisma.movie.findUnique({ where: { tmdbId } });
      if (!movie) {
        const details = await tmdbService.getMovieDetails(tmdbId);
        if (!details) throw new NotFoundError('Movie not found');
        movie = await prisma.movie.create({
          data: {
            tmdbId,
            title: details.title,
            slug: `${details.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) || 'movie'}-${tmdbId}`,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            releaseDate: details.releaseDate ? new Date(details.releaseDate) : null,
            runtime: details.runtime,
            tmdbVoteAverage: details.tmdbVoteAverage,
            tmdbVoteCount: details.tmdbVoteCount,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
          },
        });
      }
      resolvedTargetId = movie.id;
    } else if (input.mediaType === 'TV' && tmdbTvMatch) {
      const tmdbId = Number(tmdbTvMatch[1]);
      let series = await prisma.tVSeries.findUnique({ where: { tmdbId } });
      if (!series) {
        const details = await tmdbService.getTvDetails(tmdbId);
        if (!details) throw new NotFoundError('TV series not found');
        series = await prisma.tVSeries.create({
          data: {
            tmdbId,
            title: details.title,
            slug: `${details.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) || 'series'}-${tmdbId}`,
            overview: details.overview,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            firstAirDate: details.firstAirDate ? new Date(details.firstAirDate) : null,
            numberOfSeasons: details.numberOfSeasons,
            numberOfEpisodes: details.numberOfEpisodes,
            tmdbVoteAverage: details.tmdbVoteAverage,
            tmdbVoteCount: details.tmdbVoteCount,
            popularity: details.popularity,
            trailerUrl: details.trailerUrl,
            castJson: details.cast as unknown as object,
            crewJson: details.crew as unknown as object,
          },
        });
      }
      resolvedTargetId = series.id;
    }

    const review = await prisma.review.create({
      data: {
        userId,
        mediaType: input.mediaType,
        movieId: input.mediaType === 'MOVIE' ? resolvedTargetId : null,
        tvSeriesId: input.mediaType === 'TV' ? resolvedTargetId : null,
        content: input.content.trim(),
        isSpoiler: Boolean(input.isSpoiler),
      },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
    });

    if (input.score && input.score >= 1 && input.score <= 10) {
      if (input.mediaType === 'MOVIE') {
        await prisma.rating.upsert({
          where: { userId_mediaType_movieId: { userId, mediaType: 'MOVIE', movieId: resolvedTargetId } },
          update: { score: input.score },
          create: { userId, mediaType: 'MOVIE', movieId: resolvedTargetId, score: input.score },
        });
        const agg = await prisma.rating.aggregate({
          where: { movieId: resolvedTargetId },
          _avg: { score: true },
          _count: { score: true },
        });
        await prisma.movie.update({
          where: { id: resolvedTargetId },
          data: {
            ratingAvg: Number((agg._avg.score ?? 0).toFixed(1)),
            ratingCount: agg._count.score,
          },
        });
      } else {
        await prisma.rating.upsert({
          where: { userId_mediaType_tvSeriesId: { userId, mediaType: 'TV', tvSeriesId: resolvedTargetId } },
          update: { score: input.score },
          create: { userId, mediaType: 'TV', tvSeriesId: resolvedTargetId, score: input.score },
        });
        const agg = await prisma.rating.aggregate({
          where: { tvSeriesId: resolvedTargetId },
          _avg: { score: true },
          _count: { score: true },
        });
        await prisma.tVSeries.update({
          where: { id: resolvedTargetId },
          data: {
            ratingAvg: Number((agg._avg.score ?? 0).toFixed(1)),
            ratingCount: agg._count.score,
          },
        });
      }
    }

    return review;
  },

  async getPerson(personId: number, signal?: AbortSignal) {
    const person = await tmdbService.getPersonDetails(personId, signal);
    if (!person) {
      throw new NotFoundError('Person not found or TMDB credentials unavailable');
    }
    return person;
  },

  async getCalendar(signal?: AbortSignal) {
    const [remote, localMovies, localSeries] = await Promise.all([
      tmdbService.getCalendarFeed(signal),
      prisma.movie.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: { releaseDate: 'desc' },
        take: 10,
      }),
      prisma.tVSeries.findMany({
        where: { status: 'PUBLISHED' },
        include: { genres: { include: { genre: true } } },
        orderBy: { firstAirDate: 'desc' },
        take: 10,
      }),
    ]);

    return {
      onTheAir: mergeCards(remote.onTheAir, localSeries.map(mapSeriesToCard)).slice(0, 20),
      upcomingMovies: mergeCards(remote.upcomingMovies, localMovies.map(mapMovieToCard)).slice(0, 20),
    };
  },
};
