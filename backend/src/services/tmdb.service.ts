import type { MediaCardDTO, MediaType, PaginatedResult, TmdbCreditPerson } from '@reelbay/shared';
import { cache } from '../config/cache.js';
import { env, isTmdbConfigured } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface TmdbRawResult {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  original_language?: string;
  genre_ids?: number[];
}

interface TmdbListResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: TmdbRawResult[];
}

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Science Fiction',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
};

function slugify(input: string, suffix?: string | number): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return suffix !== undefined ? `${base || 'title'}-${suffix}` : base || 'title';
}

export function buildTmdbImageUrl(
  filePath: string | null | undefined,
  size: 'w342' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500',
): string | null {
  if (!filePath) return null;
  if (filePath.startsWith('http://') || filePath.startsWith('https://') || filePath.startsWith('/')) {
    if (filePath.startsWith('/assets/') || filePath.startsWith('/media/')) {
      return filePath;
    }
    if (filePath.startsWith('/')) {
      return `${env.TMDB_IMAGE_BASE_URL}/${size}${filePath}`;
    }
    return filePath;
  }
  return `${env.TMDB_IMAGE_BASE_URL}/${size}/${filePath}`;
}

export function mapTmdbItemToCard(item: TmdbRawResult, fallbackType?: MediaType): MediaCardDTO {
  const mediaType: MediaType =
    item.media_type === 'tv' ? 'TV' : item.media_type === 'movie' ? 'MOVIE' : fallbackType ?? 'MOVIE';
  const title = (item.title ?? item.name ?? 'Untitled').trim();
  const releaseDate = item.release_date ?? item.first_air_date ?? null;
  const year = releaseDate && releaseDate.length >= 4 ? Number(releaseDate.slice(0, 4)) : null;

  return {
    id: `tmdb-${mediaType.toLowerCase()}-${item.id}`,
    tmdbId: item.id,
    mediaType,
    title,
    slug: slugify(title, item.id),
    overview: item.overview ?? null,
    posterPath: buildTmdbImageUrl(item.poster_path, 'w500'),
    backdropPath: buildTmdbImageUrl(item.backdrop_path, 'w1280'),
    releaseDate,
    year: Number.isFinite(year) ? year : null,
    runtime: null,
    rating: Number((item.vote_average ?? 0).toFixed(1)),
    quality: 'HD',
    languageCode: item.original_language ?? null,
    genres: (item.genre_ids ?? []).map((gid) => TMDB_GENRE_MAP[gid]).filter(Boolean),
    isLocalCatalog: false,
  };
}

function pickWatchProviders(raw: unknown): Record<string, unknown> {
  const results = (raw as { results?: Record<string, unknown> } | undefined)?.results ?? {};
  const regions = ['US', 'IN', 'GB', 'CA', 'AU', 'KR', 'JP', 'DE'];
  const compact: Record<string, unknown> = {};
  for (const code of regions) {
    if (results[code]) compact[code] = results[code];
  }
  return compact;
}

class TmdbService {
  private async request<T>(
    endpoint: string,
    params: Record<string, string | number | boolean | undefined> = {},
    options: { ttlSeconds?: number; signal?: AbortSignal; retries?: number } = {},
  ): Promise<T | null> {
    if (!isTmdbConfigured()) {
      return null;
    }

    const url = new URL(`${env.TMDB_BASE_URL}${endpoint}`);
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
    if (!env.TMDB_READ_ACCESS_TOKEN && env.TMDB_API_KEY) {
      url.searchParams.set('api_key', env.TMDB_API_KEY);
    }

    const cacheKey = `tmdb:${endpoint}:${url.searchParams.toString()}`;
    const cached = await cache.get<T>(cacheKey);
    if (cached) return cached;

    const retries = options.retries ?? 2;
    const ttlSeconds = options.ttlSeconds ?? 600;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const onExternalAbort = () => controller.abort();
      options.signal?.addEventListener('abort', onExternalAbort, { once: true });

      try {
        const headers: Record<string, string> = {
          Accept: 'application/json',
        };
        if (env.TMDB_READ_ACCESS_TOKEN) {
          headers.Authorization = `Bearer ${env.TMDB_READ_ACCESS_TOKEN}`;
        }

        const res = await fetch(url.toString(), {
          headers,
          signal: controller.signal,
        });

        if (res.status === 429 || res.status >= 500) {
          if (attempt < retries) {
            await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
            continue;
          }
          logger.warn('TMDB upstream error after retries', { endpoint, status: res.status });
          return null;
        }

        if (!res.ok) {
          logger.warn('TMDB non-OK response', { endpoint, status: res.status });
          return null;
        }

        const data = (await res.json()) as T;
        await cache.set(cacheKey, data, ttlSeconds);
        return data;
      } catch (err) {
        if (options.signal?.aborted) {
          return null;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
          continue;
        }
        logger.warn('TMDB request failed', {
          endpoint,
          error: err instanceof Error ? err.message : String(err),
        });
        return null;
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener('abort', onExternalAbort);
      }
    }
    return null;
  }

  getStatus() {
    const configured = isTmdbConfigured();
    return {
      configured,
      attribution:
        'This product uses the TMDB API but is not endorsed or certified by TMDB.',
      message: configured
        ? 'TMDB API integration is configured and active.'
        : 'TMDB credentials are not configured on the backend. Set TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY in backend/.env to enable live TMDB metadata.',
    };
  }

  async getList(
    feed:
      | 'trending_day'
      | 'trending_week'
      | 'popular_movies'
      | 'top_rated_movies'
      | 'upcoming_movies'
      | 'now_playing_movies'
      | 'popular_tv'
      | 'top_rated_tv'
      | 'tamil_movies'
      | 'hindi_movies'
      | 'telugu_movies'
      | 'malayalam_movies'
      | 'kannada_movies'
      | 'english_movies'
      | 'korean_dramas'
      | 'anime',
    page = 1,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MediaCardDTO> | null> {
    let endpoint = '/trending/all/day';
    let params: Record<string, string | number | undefined> = { page };
    let fallbackType: MediaType | undefined;

    switch (feed) {
      case 'trending_day':
        endpoint = '/trending/all/day';
        break;
      case 'trending_week':
        endpoint = '/trending/all/week';
        break;
      case 'popular_movies':
        endpoint = '/movie/popular';
        fallbackType = 'MOVIE';
        break;
      case 'top_rated_movies':
        endpoint = '/movie/top_rated';
        fallbackType = 'MOVIE';
        break;
      case 'upcoming_movies':
        endpoint = '/movie/upcoming';
        fallbackType = 'MOVIE';
        break;
      case 'now_playing_movies':
        endpoint = '/movie/now_playing';
        fallbackType = 'MOVIE';
        break;
      case 'popular_tv':
        endpoint = '/tv/popular';
        fallbackType = 'TV';
        break;
      case 'top_rated_tv':
        endpoint = '/tv/top_rated';
        fallbackType = 'TV';
        break;
      case 'tamil_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'ta', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'hindi_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'hi', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'telugu_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'te', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'malayalam_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'ml', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'kannada_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'kn', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'english_movies':
        endpoint = '/discover/movie';
        params = { page, with_original_language: 'en', sort_by: 'popularity.desc' };
        fallbackType = 'MOVIE';
        break;
      case 'korean_dramas':
        endpoint = '/discover/tv';
        params = { page, with_original_language: 'ko', sort_by: 'popularity.desc' };
        fallbackType = 'TV';
        break;
      case 'anime':
        endpoint = '/discover/tv';
        params = {
          page,
          with_genres: '16',
          with_original_language: 'ja',
          sort_by: 'popularity.desc',
        };
        fallbackType = 'TV';
        break;
    }

    const data = await this.request<TmdbListResponse>(endpoint, params, {
      ttlSeconds: 600,
      signal,
    });
    if (!data) return null;

    const items = (data.results ?? [])
      .filter((r) => r.media_type !== 'person')
      .map((r) => mapTmdbItemToCard(r, fallbackType));

    return {
      items,
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
    };
  }

  async discover(
    filters: {
      mediaType: MediaType;
      genreTmdbId?: number;
      language?: string;
      country?: string;
      year?: number;
      minRating?: number;
      sortBy?: string;
      kidsSafe?: boolean;
      page?: number;
    },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MediaCardDTO> | null> {
    const endpoint = filters.mediaType === 'TV' ? '/discover/tv' : '/discover/movie';
    const params: Record<string, string | number | boolean | undefined> = {
      page: filters.page ?? 1,
      sort_by: filters.sortBy ?? 'popularity.desc',
      with_genres: filters.genreTmdbId,
      with_original_language: filters.language,
      with_origin_country: filters.country,
      'vote_average.gte': filters.minRating,
      include_adult: false,
      ...(filters.kidsSafe
        ? {
            certification_country: 'US',
            'certification.lte': 'PG',
          }
        : {}),
      ...(filters.mediaType === 'MOVIE'
        ? { primary_release_year: filters.year }
        : { first_air_date_year: filters.year }),
    };

    const data = await this.request<TmdbListResponse>(endpoint, params, {
      ttlSeconds: 300,
      signal,
    });
    if (!data) return null;

    return {
      items: (data.results ?? []).map((r) => mapTmdbItemToCard(r, filters.mediaType)),
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
    };
  }

  async searchMulti(
    query: string,
    page = 1,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MediaCardDTO> | null> {
    const data = await this.request<TmdbListResponse>(
      '/search/multi',
      { query, page, include_adult: false },
      { ttlSeconds: 180, signal },
    );
    if (!data) return null;

    const items = (data.results ?? [])
      .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
      .map((r) => mapTmdbItemToCard(r));

    return {
      items,
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
    };
  }

  async getMovieDetails(tmdbId: number, signal?: AbortSignal) {
    const data = await this.request<Record<string, unknown>>(
      `/movie/${tmdbId}`,
      {
        append_to_response: 'credits,videos,recommendations,similar,watch/providers,external_ids',
        include_video_language: 'en,ta,hi,te,ml,kn,ko,ja,null',
      },
      { ttlSeconds: 1800, signal },
    );
    if (!data) return null;

    const rawVideos = ((data.videos as { results?: Array<Record<string, unknown>> })?.results ?? []).filter(
      (v) => v.site === 'YouTube' && Boolean(v.key),
    );
    const typeRank = (t: unknown) => (t === 'Trailer' ? 0 : t === 'Teaser' ? 1 : 2);
    const sortedVideos = [...rawVideos].sort((a, b) => {
      const offDiff = Number(Boolean(b.official)) - Number(Boolean(a.official));
      if (offDiff !== 0) return offDiff;
      return typeRank(a.type) - typeRank(b.type);
    });
    const trailers = sortedVideos.slice(0, 8).map((v) => ({
      id: String(v.id ?? v.key),
      key: String(v.key),
      name: String(v.name ?? 'Official Trailer'),
      type: String(v.type ?? 'Trailer'),
      official: Boolean(v.official),
      embedUrl: `https://www.youtube-nocookie.com/embed/${String(v.key)}`,
    }));
    const primaryTrailer = trailers[0]?.embedUrl ?? null;
    const primaryTrailerKey = trailers[0]?.key ?? null;

    const credits = (data.credits as { cast?: Array<Record<string, unknown>>; crew?: Array<Record<string, unknown>> }) ?? {};
    const cast: TmdbCreditPerson[] = (credits.cast ?? []).slice(0, 18).map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ''),
      character: c.character ? String(c.character) : undefined,
      profilePath: buildTmdbImageUrl(c.profile_path as string | null, 'w342'),
    }));
    const crew: TmdbCreditPerson[] = (credits.crew ?? [])
      .filter((c) => ['Director', 'Writer', 'Screenplay', 'Producer'].includes(String(c.job)))
      .slice(0, 10)
      .map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? ''),
        job: c.job ? String(c.job) : undefined,
        department: c.department ? String(c.department) : undefined,
        profilePath: buildTmdbImageUrl(c.profile_path as string | null, 'w342'),
      }));

    const recs = ((data.recommendations as { results?: TmdbRawResult[] })?.results ?? [])
      .slice(0, 16)
      .map((r) => mapTmdbItemToCard(r, 'MOVIE'));
    const similar = ((data.similar as { results?: TmdbRawResult[] })?.results ?? [])
      .slice(0, 16)
      .map((r) => mapTmdbItemToCard(r, 'MOVIE'));

    return {
      tmdbId: Number(data.id),
      mediaType: 'MOVIE' as const,
      title: String(data.title ?? ''),
      originalTitle: data.original_title ? String(data.original_title) : null,
      tagline: data.tagline ? String(data.tagline) : null,
      overview: data.overview ? String(data.overview) : null,
      posterPath: buildTmdbImageUrl(data.poster_path as string | null, 'w500'),
      backdropPath: buildTmdbImageUrl(data.backdrop_path as string | null, 'w1280'),
      releaseDate: data.release_date ? String(data.release_date) : null,
      runtime: typeof data.runtime === 'number' ? data.runtime : null,
      tmdbVoteAverage: Number(Number(data.vote_average ?? 0).toFixed(1)),
      tmdbVoteCount: Number(data.vote_count ?? 0),
      popularity: Number(data.popularity ?? 0),
      originalLanguageCode: data.original_language ? String(data.original_language) : null,
      imdbId: (data.external_ids as { imdb_id?: string })?.imdb_id ?? null,
      genres: ((data.genres as Array<{ id: number; name: string }>) ?? []).map((g) => ({
        tmdbId: g.id,
        name: g.name,
      })),
      countries: ((data.production_countries as Array<{ iso_3166_1: string; name: string }>) ?? []).map(
        (c) => ({ code: c.iso_3166_1, name: c.name }),
      ),
      trailerUrl: primaryTrailer,
      trailerKey: primaryTrailerKey,
      trailers,
      cast,
      crew,
      recommendations: recs,
      similar,
      watchProviders: pickWatchProviders(data['watch/providers']),
    };
  }

  async getTvDetails(tmdbId: number, signal?: AbortSignal) {
    const data = await this.request<Record<string, unknown>>(
      `/tv/${tmdbId}`,
      {
        append_to_response: 'credits,videos,recommendations,similar,watch/providers,external_ids',
        include_video_language: 'en,ta,hi,te,ml,kn,ko,ja,null',
      },
      { ttlSeconds: 1800, signal },
    );
    if (!data) return null;

    const rawVideos = ((data.videos as { results?: Array<Record<string, unknown>> })?.results ?? []).filter(
      (v) => v.site === 'YouTube' && Boolean(v.key),
    );
    const typeRank = (t: unknown) => (t === 'Trailer' ? 0 : t === 'Teaser' ? 1 : 2);
    const sortedVideos = [...rawVideos].sort((a, b) => {
      const offDiff = Number(Boolean(b.official)) - Number(Boolean(a.official));
      if (offDiff !== 0) return offDiff;
      return typeRank(a.type) - typeRank(b.type);
    });
    const trailers = sortedVideos.slice(0, 8).map((v) => ({
      id: String(v.id ?? v.key),
      key: String(v.key),
      name: String(v.name ?? 'Official Trailer'),
      type: String(v.type ?? 'Trailer'),
      official: Boolean(v.official),
      embedUrl: `https://www.youtube-nocookie.com/embed/${String(v.key)}`,
    }));
    const primaryTrailer = trailers[0]?.embedUrl ?? null;
    const primaryTrailerKey = trailers[0]?.key ?? null;

    const credits = (data.credits as { cast?: Array<Record<string, unknown>>; crew?: Array<Record<string, unknown>> }) ?? {};
    const cast: TmdbCreditPerson[] = (credits.cast ?? []).slice(0, 18).map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ''),
      character: c.character ? String(c.character) : undefined,
      profilePath: buildTmdbImageUrl(c.profile_path as string | null, 'w342'),
    }));
    const crew: TmdbCreditPerson[] = (credits.crew ?? []).slice(0, 10).map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ''),
      job: c.job ? String(c.job) : undefined,
      department: c.department ? String(c.department) : undefined,
      profilePath: buildTmdbImageUrl(c.profile_path as string | null, 'w342'),
    }));

    const seasons = ((data.seasons as Array<Record<string, unknown>>) ?? [])
      .filter((s) => Number(s.season_number) > 0)
      .map((s) => ({
        tmdbId: Number(s.id),
        seasonNumber: Number(s.season_number),
        name: String(s.name ?? `Season ${s.season_number}`),
        overview: s.overview ? String(s.overview) : null,
        posterPath: buildTmdbImageUrl(s.poster_path as string | null, 'w500'),
        airDate: s.air_date ? String(s.air_date) : null,
        episodeCount: Number(s.episode_count ?? 0),
      }));

    const recs = ((data.recommendations as { results?: TmdbRawResult[] })?.results ?? [])
      .slice(0, 16)
      .map((r) => mapTmdbItemToCard(r, 'TV'));
    const similar = ((data.similar as { results?: TmdbRawResult[] })?.results ?? [])
      .slice(0, 16)
      .map((r) => mapTmdbItemToCard(r, 'TV'));

    const runtimes = (data.episode_run_time as number[]) ?? [];

    return {
      tmdbId: Number(data.id),
      mediaType: 'TV' as const,
      title: String(data.name ?? ''),
      originalTitle: data.original_name ? String(data.original_name) : null,
      tagline: data.tagline ? String(data.tagline) : null,
      overview: data.overview ? String(data.overview) : null,
      posterPath: buildTmdbImageUrl(data.poster_path as string | null, 'w500'),
      backdropPath: buildTmdbImageUrl(data.backdrop_path as string | null, 'w1280'),
      firstAirDate: data.first_air_date ? String(data.first_air_date) : null,
      lastAirDate: data.last_air_date ? String(data.last_air_date) : null,
      numberOfSeasons: Number(data.number_of_seasons ?? seasons.length),
      numberOfEpisodes: Number(data.number_of_episodes ?? 0),
      episodeRuntime: runtimes[0] ?? null,
      tmdbVoteAverage: Number(Number(data.vote_average ?? 0).toFixed(1)),
      tmdbVoteCount: Number(data.vote_count ?? 0),
      popularity: Number(data.popularity ?? 0),
      originalLanguageCode: data.original_language ? String(data.original_language) : null,
      imdbId: (data.external_ids as { imdb_id?: string })?.imdb_id ?? null,
      genres: ((data.genres as Array<{ id: number; name: string }>) ?? []).map((g) => ({
        tmdbId: g.id,
        name: g.name,
      })),
      countries: ((data.origin_country as string[]) ?? []).map((code) => ({
        code,
        name: code,
      })),
      trailerUrl: primaryTrailer,
      trailerKey: primaryTrailerKey,
      trailers,
      seasons,
      cast,
      crew,
      recommendations: recs,
      similar,
      watchProviders: pickWatchProviders(data['watch/providers']),
    };
  }

  async getTvSeasonDetails(tmdbId: number, seasonNumber: number, signal?: AbortSignal) {
    const data = await this.request<Record<string, unknown>>(
      `/tv/${tmdbId}/season/${seasonNumber}`,
      {},
      { ttlSeconds: 1800, signal },
    );
    if (!data) return null;

    const episodes = ((data.episodes as Array<Record<string, unknown>>) ?? []).map((ep) => ({
      tmdbId: Number(ep.id),
      seasonNumber: Number(ep.season_number ?? seasonNumber),
      episodeNumber: Number(ep.episode_number),
      title: String(ep.name ?? `Episode ${ep.episode_number}`),
      overview: ep.overview ? String(ep.overview) : null,
      stillPath: buildTmdbImageUrl(ep.still_path as string | null, 'w780'),
      airDate: ep.air_date ? String(ep.air_date) : null,
      runtime: typeof ep.runtime === 'number' ? ep.runtime : null,
    }));

    return {
      tmdbId: Number(data.id ?? tmdbId),
      seasonNumber: Number(data.season_number ?? seasonNumber),
      name: String(data.name ?? `Season ${seasonNumber}`),
      overview: data.overview ? String(data.overview) : null,
      posterPath: buildTmdbImageUrl(data.poster_path as string | null, 'w500'),
      episodes,
    };
  }

  async getPersonDetails(personId: number, signal?: AbortSignal) {
    const data = await this.request<Record<string, unknown>>(
      `/person/${personId}`,
      { append_to_response: 'combined_credits' },
      { ttlSeconds: 3600, signal },
    );
    if (!data) return null;

    const combined = (data.combined_credits as { cast?: TmdbRawResult[]; crew?: TmdbRawResult[] }) ?? {};
    const seen = new Set<string>();
    const credits: MediaCardDTO[] = [];
    for (const item of [...(combined.cast ?? []), ...(combined.crew ?? [])]) {
      if (item.media_type !== 'movie' && item.media_type !== 'tv') continue;
      const key = `${item.media_type}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      credits.push(mapTmdbItemToCard(item));
    }
    credits.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

    return {
      id: Number(data.id),
      name: String(data.name ?? 'Unknown'),
      biography: data.biography ? String(data.biography) : null,
      birthday: data.birthday ? String(data.birthday) : null,
      deathday: data.deathday ? String(data.deathday) : null,
      placeOfBirth: data.place_of_birth ? String(data.place_of_birth) : null,
      knownForDepartment: data.known_for_department ? String(data.known_for_department) : null,
      profilePath: buildTmdbImageUrl(data.profile_path as string | null, 'w500'),
      credits: credits.slice(0, 36),
    };
  }

  async getCalendarFeed(signal?: AbortSignal) {
    const [onTheAir, upcoming] = await Promise.all([
      this.request<TmdbListResponse>('/tv/on_the_air', { page: 1 }, { ttlSeconds: 600, signal }),
      this.request<TmdbListResponse>('/movie/upcoming', { page: 1 }, { ttlSeconds: 600, signal }),
    ]);

    return {
      onTheAir: (onTheAir?.results ?? []).map((r) => mapTmdbItemToCard(r, 'TV')),
      upcomingMovies: (upcoming?.results ?? []).map((r) => mapTmdbItemToCard(r, 'MOVIE')),
    };
  }
}

export const tmdbService = new TmdbService();
