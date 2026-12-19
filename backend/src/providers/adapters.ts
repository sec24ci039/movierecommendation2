import type { SourceMediaType } from '@reelbay/shared';
import type { ProbeResult, ProviderDefinition, StreamingProviderAdapter } from './types.js';

function isAllowedMediaUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith('/')) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export class BaseStreamingProviderAdapter implements StreamingProviderAdapter {
  public readonly definition: ProviderDefinition;

  constructor(definition: ProviderDefinition) {
    this.definition = definition;
  }

  canHandleSourceType(sourceType: SourceMediaType): boolean {
    if (this.definition.type === 'IFRAME') return sourceType === 'IFRAME';
    if (this.definition.type === 'HLS') return sourceType === 'HLS' || sourceType === 'MP4';
    if (this.definition.type === 'MP4') return sourceType === 'MP4' || sourceType === 'HLS';
    if (this.definition.type === 'WEBM') return sourceType === 'WEBM' || sourceType === 'MP4';
    return true; // CLOUD, CDN, SELF_HOSTED support MP4/WebM/HLS/IFRAME
  }

  validateMediaUrl(url: string, sourceType: SourceMediaType): { valid: boolean; reason?: string } {
    if (!url || !url.trim()) {
      return { valid: false, reason: 'Media URL is required' };
    }
    if (!isAllowedMediaUrl(url.trim())) {
      return { valid: false, reason: 'URL must be a relative path or http(s) URL' };
    }
    if (sourceType === 'IFRAME' && url.startsWith('javascript:')) {
      return { valid: false, reason: 'Unsafe iframe URL scheme' };
    }
    return { valid: true };
  }

  async probeSource(url: string, sourceType: SourceMediaType): Promise<ProbeResult> {
    // Cross-origin iframe players cannot be verified server-side without a supported player event API
    if (sourceType === 'IFRAME') {
      return {
        verificationState: 'UNKNOWN',
        latencyMs: null,
        error: 'Cross-origin iframe playback requires client player event verification',
      };
    }

    if (url.startsWith('/')) {
      return {
        verificationState: 'CONFIGURED',
        latencyMs: 0,
      };
    }

    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
      });
      const latencyMs = Date.now() - start;
      if (response.ok) {
        return { verificationState: 'VERIFIED', latencyMs };
      }
      return {
        verificationState: 'FAILED',
        latencyMs,
        error: `HTTP ${response.status} ${response.statusText}`,
      };
    } catch (err) {
      return {
        verificationState: 'FAILED',
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Network probe failed',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
