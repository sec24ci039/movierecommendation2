import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may contain letters, numbers, and underscores only'),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(60).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(8),
  password: z.string().min(8).max(128),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(8),
});

export const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
  preferredSubtitle: z.string().min(2).max(10).optional(),
  autoplayNext: z.boolean().optional(),
  autoPreviewTrailer: z.boolean().optional(),
  defaultQuality: z.enum(['AUTO', '2160p', '1080p', '720p', '480p', '360p']).optional(),
  defaultPlaybackRate: z.number().min(0.5).max(2.0).optional(),
});

export const browseQuerySchema = z.object({
  type: z.enum(['ALL', 'MOVIE', 'TV']).optional().default('ALL'),
  genre: z.string().optional(),
  language: z.string().optional(),
  country: z.string().optional(),
  year: z.coerce.number().int().min(1900).max(2035).optional(),
  minRating: z.coerce.number().min(0).max(10).optional(),
  sort: z.enum(['popular', 'latest', 'top_rated', 'trending']).optional().default('popular'),
  q: z.string().optional(),
  kidsSafe: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(40).optional().default(24),
});

export const toggleMediaSchema = z.object({
  mediaType: z.enum(['MOVIE', 'TV']),
  movieId: z.string().optional(),
  tvSeriesId: z.string().optional(),
  tmdbId: z.number().int().positive().optional(),
  titleSnapshot: z.string().min(1).max(200),
  posterSnapshot: z.string().nullable().optional(),
});

export const watchProgressSchema = z.object({
  mediaType: z.enum(['MOVIE', 'TV']),
  movieId: z.string().optional(),
  tvSeriesId: z.string().optional(),
  episodeId: z.string().optional(),
  tmdbId: z.number().int().positive().optional(),
  seasonNumber: z.number().int().min(0).optional(),
  episodeNumber: z.number().int().min(1).optional(),
  titleSnapshot: z.string().min(1).max(200),
  posterSnapshot: z.string().nullable().optional(),
  positionSeconds: z.number().int().min(0),
  durationSeconds: z.number().int().min(0),
  lastProviderId: z.string().optional(),
});

export const reviewSchema = z.object({
  mediaType: z.enum(['MOVIE', 'TV']),
  targetId: z.string().min(1),
  content: z.string().min(2).max(1000),
  isSpoiler: z.boolean().optional(),
  score: z.number().int().min(1).max(10).optional(),
});

export const telemetrySchema = z.object({
  sourceId: z.string().min(1),
  status: z.enum(['VERIFIED', 'FAILED']),
  errorMessage: z.string().max(500).optional(),
});

export const adminMovieSchema = z.object({
  title: z.string().min(1).max(200),
  tmdbId: z.number().int().positive().nullable().optional(),
  overview: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  posterPath: z.string().nullable().optional(),
  backdropPath: z.string().nullable().optional(),
  releaseDate: z.string().nullable().optional(),
  runtime: z.number().int().positive().nullable().optional(),
  quality: z.string().optional(),
  trailerUrl: z.string().nullable().optional(),
  originalLanguageCode: z.string().nullable().optional(),
  countryCode: z.string().nullable().optional(),
  isFeatured: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  status: z.enum(['PUBLISHED', 'DRAFT', 'ARCHIVED']).optional(),
  genreIds: z.array(z.string()).optional(),
});

export const adminSeriesSchema = z.object({
  title: z.string().min(1).max(200),
  overview: z.string().nullable().optional(),
  posterPath: z.string().nullable().optional(),
  backdropPath: z.string().nullable().optional(),
  firstAirDate: z.string().nullable().optional(),
  quality: z.string().optional(),
  originalLanguageCode: z.string().nullable().optional(),
  isFeatured: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  status: z.enum(['PUBLISHED', 'DRAFT', 'ARCHIVED']).optional(),
});

export const adminEpisodeSchema = z.object({
  seasonNumber: z.number().int().min(1),
  seasonName: z.string().optional(),
  episodeNumber: z.number().int().min(1),
  episodeTitle: z.string().min(1).max(200),
  overview: z.string().nullable().optional(),
  runtime: z.number().int().positive().nullable().optional(),
  stillPath: z.string().nullable().optional(),
  introStartSeconds: z.number().int().min(0).nullable().optional(),
  introEndSeconds: z.number().int().min(0).nullable().optional(),
});

export const viewerProfileSchema = z.object({
  name: z.string().min(1).max(40),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isKids: z.boolean().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
});

export const adminProviderSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(100),
  description: z.string().nullable().optional(),
  type: z.enum(['MP4', 'WEBM', 'HLS', 'IFRAME', 'CLOUD', 'CDN', 'SELF_HOSTED']),
  baseUrl: z.string().nullable().optional(),
  priority: z.number().int().min(1).max(1000).optional(),
  isEnabled: z.boolean().optional(),
  isConfigured: z.boolean().optional(),
});

export const adminAssignSourceSchema = z.object({
  providerId: z.string().min(1),
  movieId: z.string().nullable().optional(),
  episodeId: z.string().nullable().optional(),
  label: z.string().min(1).max(100),
  sourceType: z.enum(['MP4', 'WEBM', 'HLS', 'IFRAME']),
  mediaUrl: z.string().min(1),
  quality: z.enum(['AUTO', '2160p', '1080p', '720p', '480p', '360p']).optional(),
  languageCode: z.string().min(2).max(10).optional(),
  isPrimary: z.boolean().optional(),
  isEnabled: z.boolean().optional(),
  subtitles: z
    .array(
      z.object({
        languageCode: z.string().min(2).max(10),
        label: z.string().min(1).max(60),
        format: z.enum(['VTT', 'SRT']).optional(),
        url: z.string().min(1),
        isDefault: z.boolean().optional(),
      }),
    )
    .optional(),
});

export const adminSettingsSchema = z.object({
  siteName: z.string().min(1).max(80).optional(),
  logoUrl: z.string().nullable().optional(),
  faviconUrl: z.string().nullable().optional(),
  themeAccent: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  defaultLanguage: z.string().min(2).max(10).optional(),
  maintenanceMode: z.boolean().optional(),
  homepageSectionsJson: z.unknown().optional(),
});
