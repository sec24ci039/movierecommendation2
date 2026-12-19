export type MediaType = 'MOVIE' | 'TV';

export type ContentStatus = 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';

export type UserRole = 'USER' | 'ADMIN';

export type ProviderSourceType = 'MP4' | 'WEBM' | 'HLS' | 'IFRAME' | 'CLOUD' | 'CDN' | 'SELF_HOSTED';

export type SourceMediaType = 'MP4' | 'WEBM' | 'HLS' | 'IFRAME';

export type HealthStatus = 'UNKNOWN' | 'CONFIGURED' | 'VERIFIED' | 'FAILED';

export type VideoQuality = 'AUTO' | '2160p' | '1080p' | '720p' | '480p' | '360p';

export interface StreamingProviderDTO {
  id: string;
  key: string;
  name: string;
  description: string | null;
  type: ProviderSourceType;
  baseUrl: string | null;
  priority: number;
  isEnabled: boolean;
  isConfigured: boolean;
  healthStatus: HealthStatus;
  supportsAutoQuality: boolean;
  supportsSubtitles: boolean;
  supportsPositionSync: boolean;
  lastCheckedAt: string | null;
  lastError: string | null;
}

export interface SubtitleTrackDTO {
  id: string;
  languageCode: string;
  label: string;
  format: 'VTT' | 'SRT';
  url: string;
  isDefault: boolean;
}

export interface StreamingSourceDTO {
  id: string;
  providerId: string;
  providerKey: string;
  providerName: string;
  serverNumber: number;
  label: string;
  sourceType: SourceMediaType;
  mediaUrl: string;
  quality: VideoQuality;
  languageCode: string;
  isPrimary: boolean;
  isEnabled: boolean;
  verificationState: HealthStatus;
  lastVerifiedAt: string | null;
  failureCount: number;
  lastError: string | null;
  supportsPositionSync: boolean;
  subtitles: SubtitleTrackDTO[];
}

export interface TmdbCreditPerson {
  id: number;
  name: string;
  character?: string;
  job?: string;
  department?: string;
  profilePath: string | null;
}

export interface MediaCardDTO {
  id: string;
  tmdbId: number | null;
  mediaType: MediaType;
  title: string;
  slug: string;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  year: number | null;
  runtime: number | null;
  rating: number;
  quality: string;
  languageCode: string | null;
  genres: string[];
  episodeCount?: number | null;
  latestEpisodeLabel?: string | null;
  isLocalCatalog?: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalResults: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
