import type { HealthStatus, SourceMediaType, StreamingSourceDTO, VideoQuality } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import { providerRegistry } from '../providers/registry.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const providerService = {
  /**
   * Ensures all built-in 30 provider slots exist in the database without marking
   * unconfigured ones as configured/verified.
   */
  async syncBuiltinProviders(): Promise<void> {
    const defs = providerRegistry.listDefinitions();
    for (const def of defs) {
      await prisma.streamingProvider.upsert({
        where: { key: def.key },
        update: {
          type: def.type,
          supportsAutoQuality: def.supportsAutoQuality,
          supportsSubtitles: def.supportsSubtitles,
          supportsPositionSync: def.supportsPositionSync,
        },
        create: {
          key: def.key,
          name: def.name,
          description: def.description,
          type: def.type,
          priority: def.priority,
          isEnabled: false,
          isConfigured: false,
          healthStatus: 'UNKNOWN',
          supportsAutoQuality: def.supportsAutoQuality,
          supportsSubtitles: def.supportsSubtitles,
          supportsPositionSync: def.supportsPositionSync,
        },
      });
    }
  },

  /**
   * Viewer-facing query: ONLY returns enabled, configured playback sources whose
   * parent provider is enabled and configured. Never returns unconfigured slots.
   */
  async getPlaybackSourcesForMovie(movieId: string): Promise<StreamingSourceDTO[]> {
    const sources = await prisma.streamingSource.findMany({
      where: {
        movieId,
        isEnabled: true,
        mediaUrl: { not: '' },
        provider: {
          isEnabled: true,
          isConfigured: true,
        },
      },
      include: {
        provider: true,
        subtitles: true,
      },
      orderBy: [{ isPrimary: 'desc' }, { provider: { priority: 'asc' } }, { createdAt: 'asc' }],
    });

    const movieSubtitles = await prisma.subtitle.findMany({
      where: { movieId, sourceId: null },
      orderBy: [{ isDefault: 'desc' }, { label: 'asc' }],
    });

    return sources.map((src, index) => ({
      id: src.id,
      providerId: src.providerId,
      providerKey: src.provider.key,
      providerName: src.provider.name,
      serverNumber: index + 1,
      label: src.label,
      sourceType: src.sourceType as SourceMediaType,
      mediaUrl: src.mediaUrl,
      quality: src.quality as VideoQuality,
      languageCode: src.languageCode,
      isPrimary: src.isPrimary,
      isEnabled: src.isEnabled,
      verificationState: src.verificationState as HealthStatus,
      lastVerifiedAt: src.lastVerifiedAt ? src.lastVerifiedAt.toISOString() : null,
      failureCount: src.failureCount,
      lastError: src.lastError,
      supportsPositionSync:
        src.sourceType !== 'IFRAME' && src.provider.supportsPositionSync,
      subtitles: [...src.subtitles, ...movieSubtitles].map((sub) => ({
        id: sub.id,
        languageCode: sub.languageCode,
        label: sub.label,
        format: sub.format as 'VTT' | 'SRT',
        url: sub.url,
        isDefault: sub.isDefault,
      })),
    }));
  },

  async getPlaybackSourcesForEpisode(episodeId: string): Promise<StreamingSourceDTO[]> {
    const sources = await prisma.streamingSource.findMany({
      where: {
        episodeId,
        isEnabled: true,
        mediaUrl: { not: '' },
        provider: {
          isEnabled: true,
          isConfigured: true,
        },
      },
      include: {
        provider: true,
        subtitles: true,
      },
      orderBy: [{ isPrimary: 'desc' }, { provider: { priority: 'asc' } }, { createdAt: 'asc' }],
    });

    const episodeSubtitles = await prisma.subtitle.findMany({
      where: { episodeId, sourceId: null },
      orderBy: [{ isDefault: 'desc' }, { label: 'asc' }],
    });

    return sources.map((src, index) => ({
      id: src.id,
      providerId: src.providerId,
      providerKey: src.provider.key,
      providerName: src.provider.name,
      serverNumber: index + 1,
      label: src.label,
      sourceType: src.sourceType as SourceMediaType,
      mediaUrl: src.mediaUrl,
      quality: src.quality as VideoQuality,
      languageCode: src.languageCode,
      isPrimary: src.isPrimary,
      isEnabled: src.isEnabled,
      verificationState: src.verificationState as HealthStatus,
      lastVerifiedAt: src.lastVerifiedAt ? src.lastVerifiedAt.toISOString() : null,
      failureCount: src.failureCount,
      lastError: src.lastError,
      supportsPositionSync:
        src.sourceType !== 'IFRAME' && src.provider.supportsPositionSync,
      subtitles: [...src.subtitles, ...episodeSubtitles].map((sub) => ({
        id: sub.id,
        languageCode: sub.languageCode,
        label: sub.label,
        format: sub.format as 'VTT' | 'SRT',
        url: sub.url,
        isDefault: sub.isDefault,
      })),
    }));
  },

  async reportPlaybackTelemetry(input: {
    sourceId: string;
    status: 'VERIFIED' | 'FAILED';
    errorMessage?: string;
    userId?: string;
  }) {
    const source = await prisma.streamingSource.findUnique({
      where: { id: input.sourceId },
      include: { provider: true },
    });
    if (!source) {
      throw new NotFoundError('Streaming source not found');
    }

    // Cross-origin iframes without a supported player event API should not be marked verified blindly
    const nextState: HealthStatus =
      source.sourceType === 'IFRAME' && input.status === 'VERIFIED'
        ? 'UNKNOWN'
        : input.status;

    const updated = await prisma.streamingSource.update({
      where: { id: source.id },
      data: {
        verificationState: nextState,
        lastVerifiedAt: nextState === 'VERIFIED' ? new Date() : source.lastVerifiedAt,
        failureCount: input.status === 'FAILED' ? { increment: 1 } : 0,
        lastError: input.status === 'FAILED' ? input.errorMessage ?? 'Playback failed' : null,
      },
    });

    await prisma.streamingProvider.update({
      where: { id: source.providerId },
      data: {
        healthStatus: nextState,
        lastCheckedAt: new Date(),
        lastError: input.status === 'FAILED' ? input.errorMessage ?? 'Source playback failure' : null,
      },
    });

    await prisma.analyticsEvent.create({
      data: {
        userId: input.userId ?? null,
        eventType: input.status === 'FAILED' ? 'PLAY_ERROR' : 'PLAY_VERIFIED',
        providerId: source.providerId,
        targetId: source.movieId ?? source.episodeId ?? source.id,
        metadataJson: {
          sourceId: source.id,
          sourceType: source.sourceType,
          errorMessage: input.errorMessage ?? null,
        },
      },
    });

    return updated;
  },

  async verifySourceHealth(sourceId: string) {
    const source = await prisma.streamingSource.findUnique({
      where: { id: sourceId },
      include: { provider: true },
    });
    if (!source) throw new NotFoundError('Streaming source not found');

    const adapter = providerRegistry.getAdapter(source.provider.key);
    const validation = adapter.validateMediaUrl(source.mediaUrl, source.sourceType as SourceMediaType);
    if (!validation.valid) {
      throw new BadRequestError(validation.reason ?? 'Invalid media URL');
    }

    const probe = await adapter.probeSource(source.mediaUrl, source.sourceType as SourceMediaType);
    const updated = await prisma.streamingSource.update({
      where: { id: source.id },
      data: {
        verificationState: probe.verificationState,
        lastVerifiedAt: probe.verificationState === 'VERIFIED' ? new Date() : source.lastVerifiedAt,
        lastError: probe.error ?? null,
      },
    });

    await prisma.streamingProvider.update({
      where: { id: source.providerId },
      data: {
        healthStatus: probe.verificationState,
        lastCheckedAt: new Date(),
        lastError: probe.error ?? null,
      },
    });

    return { source: updated, probe };
  },
};
