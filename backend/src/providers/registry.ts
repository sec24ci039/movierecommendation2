import { BaseStreamingProviderAdapter } from './adapters.js';
import type { ProviderDefinition, StreamingProviderAdapter } from './types.js';

export const BUILTIN_PROVIDER_DEFINITIONS: ProviderDefinition[] = [
  { key: 'reelbay-hls-primary', name: 'ReelBay HLS Origin', description: 'Primary self-hosted adaptive HLS (.m3u8) origin', type: 'HLS', priority: 1, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'reelbay-mp4-direct', name: 'ReelBay MP4 Direct', description: 'Direct HTML5 MP4 progressive stream', type: 'MP4', priority: 2, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'reelbay-webm-direct', name: 'ReelBay WebM Direct', description: 'Direct HTML5 WebM VP9/AV1 stream', type: 'WEBM', priority: 3, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-cloudflare-r2', name: 'Cloudflare R2 Media', description: 'Authorized Cloudflare R2 object storage CDN', type: 'CLOUD', priority: 4, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-cloudflare-stream', name: 'Cloudflare Stream HLS', description: 'Cloudflare Stream adaptive HLS delivery', type: 'CDN', priority: 5, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-aws-cloudfront', name: 'AWS CloudFront Edge', description: 'Amazon CloudFront authorized edge distribution', type: 'CDN', priority: 6, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cloud-aws-s3', name: 'Amazon S3 Origin', description: 'Signed S3 media bucket delivery', type: 'CLOUD', priority: 7, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cloud-gcs-bucket', name: 'Google Cloud Storage', description: 'GCS regional media storage bucket', type: 'CLOUD', priority: 8, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-fastly-hls', name: 'Fastly HLS Edge', description: 'Fastly low-latency HLS segment cache', type: 'CDN', priority: 9, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-bunny-stream', name: 'Bunny Stream CDN', description: 'Bunny.net authorized HLS/MP4 delivery', type: 'CDN', priority: 10, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-akamai-edge', name: 'Akamai Adaptive Media', description: 'Akamai edge HLS manifest & chunk delivery', type: 'CDN', priority: 11, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cloud-azure-blob', name: 'Azure Blob Media', description: 'Microsoft Azure Blob authorized media container', type: 'CLOUD', priority: 12, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cloud-backblaze-b2', name: 'Backblaze B2 Vault', description: 'Backblaze B2 object storage media origin', type: 'CLOUD', priority: 13, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'selfhost-nginx-vod', name: 'Nginx VOD Module', description: 'Self-hosted Nginx on-the-fly MP4-to-HLS packager', type: 'SELF_HOSTED', priority: 14, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'selfhost-minio-s3', name: 'MinIO Object Origin', description: 'Self-hosted S3-compatible MinIO media store', type: 'SELF_HOSTED', priority: 15, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'hls-mux-video', name: 'Mux Video HLS', description: 'Mux adaptive bitrate streaming playback ID', type: 'HLS', priority: 16, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'hls-livepeer-studio', name: 'Livepeer HLS', description: 'Livepeer transcoded adaptive HLS endpoint', type: 'HLS', priority: 17, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'hls-api-video', name: 'api.video HLS', description: 'api.video hosted HLS adaptive stream', type: 'HLS', priority: 18, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'hls-jwplayer-cdn', name: 'JW Player Delivery', description: 'JW Platform authorized HLS/MP4 asset', type: 'CDN', priority: 19, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'hls-bitmovin-cdn', name: 'Bitmovin Stream', description: 'Bitmovin packaged HLS stream delivery', type: 'HLS', priority: 20, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'mp4-digitalocean-spaces', name: 'DigitalOcean Spaces', description: 'DO Spaces CDN MP4 storage origin', type: 'CLOUD', priority: 21, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'mp4-wasabi-origin', name: 'Wasabi Hot Cloud', description: 'Wasabi S3-compatible media delivery', type: 'CLOUD', priority: 22, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'webm-edge-av1', name: 'WebM AV1 Edge', description: 'High-efficiency WebM AV1 CDN stream', type: 'WEBM', priority: 23, supportsAutoQuality: false, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'iframe-youtube-nocookie', name: 'YouTube Official Embed', description: 'Official YouTube nocookie embed for licensed trailers/films', type: 'IFRAME', priority: 24, supportsAutoQuality: false, supportsSubtitles: false, supportsPositionSync: false },
  { key: 'iframe-vimeo-player', name: 'Vimeo Official Embed', description: 'Official Vimeo player embed for authorized releases', type: 'IFRAME', priority: 25, supportsAutoQuality: false, supportsSubtitles: false, supportsPositionSync: false },
  { key: 'iframe-dailymotion', name: 'Dailymotion Embed', description: 'Official Dailymotion authorized player embed', type: 'IFRAME', priority: 26, supportsAutoQuality: false, supportsSubtitles: false, supportsPositionSync: false },
  { key: 'iframe-cloudflare-embed', name: 'Cloudflare Stream Embed', description: 'Official Cloudflare Stream iframe player', type: 'IFRAME', priority: 27, supportsAutoQuality: false, supportsSubtitles: false, supportsPositionSync: false },
  { key: 'iframe-custom-licensed', name: 'Licensed Partner Embed', description: 'Approved partner iframe embed slot', type: 'IFRAME', priority: 28, supportsAutoQuality: false, supportsSubtitles: false, supportsPositionSync: false },
  { key: 'selfhost-backup-mirror', name: 'ReelBay Backup Mirror', description: 'Secondary self-hosted disaster-recovery media node', type: 'SELF_HOSTED', priority: 29, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
  { key: 'cdn-regional-apac', name: 'APAC Regional Media CDN', description: 'Dedicated Asia-Pacific regional edge node for Tamil/Hindi/K-Drama/Anime', type: 'CDN', priority: 30, supportsAutoQuality: true, supportsSubtitles: true, supportsPositionSync: true },
];

class ProviderRegistry {
  private adapters = new Map<string, StreamingProviderAdapter>();

  constructor() {
    for (const def of BUILTIN_PROVIDER_DEFINITIONS) {
      this.register(new BaseStreamingProviderAdapter(def));
    }
  }

  register(adapter: StreamingProviderAdapter): void {
    this.adapters.set(adapter.definition.key, adapter);
  }

  unregister(key: string): boolean {
    return this.adapters.delete(key);
  }

  getAdapter(key: string): StreamingProviderAdapter {
    const existing = this.adapters.get(key);
    if (existing) return existing;

    // Fallback dynamic adapter for admin-created custom providers
    return new BaseStreamingProviderAdapter({
      key,
      name: key,
      description: 'Custom dynamically registered provider',
      type: 'CDN',
      priority: 100,
      supportsAutoQuality: true,
      supportsSubtitles: true,
      supportsPositionSync: true,
    });
  }

  listDefinitions(): ProviderDefinition[] {
    return Array.from(this.adapters.values())
      .map((a) => a.definition)
      .sort((a, b) => a.priority - b.priority);
  }
}

export const providerRegistry = new ProviderRegistry();
