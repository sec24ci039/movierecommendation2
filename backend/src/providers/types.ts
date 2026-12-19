import type { HealthStatus, ProviderSourceType, SourceMediaType, VideoQuality } from '@reelbay/shared';

export interface ProviderDefinition {
  key: string;
  name: string;
  description: string;
  type: ProviderSourceType;
  priority: number;
  supportsAutoQuality: boolean;
  supportsSubtitles: boolean;
  supportsPositionSync: boolean;
}

export interface ProbeResult {
  verificationState: HealthStatus;
  latencyMs: number | null;
  error?: string;
}

export interface StreamingProviderAdapter {
  readonly definition: ProviderDefinition;
  canHandleSourceType(sourceType: SourceMediaType): boolean;
  validateMediaUrl(url: string, sourceType: SourceMediaType): { valid: boolean; reason?: string };
  probeSource(url: string, sourceType: SourceMediaType): Promise<ProbeResult>;
}

export interface ResolvedSourceInput {
  id: string;
  providerId: string;
  providerKey: string;
  providerName: string;
  label: string;
  sourceType: SourceMediaType;
  mediaUrl: string;
  quality: VideoQuality;
  languageCode: string;
  isPrimary: boolean;
  isEnabled: boolean;
  verificationState: HealthStatus;
}
