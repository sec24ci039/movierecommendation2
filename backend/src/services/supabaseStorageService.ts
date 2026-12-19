import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseStorageConfigured } from '../config/env.js';

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.vtt': 'text/vtt',
  '.srt': 'application/x-subrip',
};

let adminClient: SupabaseClient | null = null;
let ensuredBucket: string | null = null;

function getSupabaseAdminClient(): SupabaseClient {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage is not configured (missing SUPABASE_URL or SUPABASE_SECRET_KEY)');
  }
  if (!adminClient) {
    adminClient = createClient(env.SUPABASE_URL.trim(), env.SUPABASE_SECRET_KEY.trim(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return adminClient;
}

async function ensurePublicBucket(client: SupabaseClient, bucketName: string): Promise<void> {
  if (ensuredBucket === bucketName) return;

  const { data: existing, error: getError } = await client.storage.getBucket(bucketName);
  if (existing) {
    ensuredBucket = bucketName;
    return;
  }

  // Bucket missing (404 / not found) -> create public bucket for streaming/subtitle assets
  if (getError) {
    const { error: createError } = await client.storage.createBucket(bucketName, {
      public: true,
      fileSizeLimit: 52428800, // 50 MB matching express.raw limit
    });
    if (createError && !createError.message.toLowerCase().includes('already exists')) {
      throw new Error(`Failed to initialize Supabase bucket "${bucketName}": ${createError.message}`);
    }
  }
  ensuredBucket = bucketName;
}

/**
 * Uploads an authorized media or subtitle asset to Supabase Storage and returns its public CDN URL.
 */
export async function uploadToSupabaseStorage(
  fileName: string,
  ext: string,
  buffer: Buffer,
): Promise<{ publicUrl: string; bucket: string; objectPath: string }> {
  const client = getSupabaseAdminClient();
  const bucket = env.SUPABASE_STORAGE_BUCKET.trim() || 'reelbay-media';
  await ensurePublicBucket(client, bucket);

  const objectPath = `uploads/${fileName}`;
  const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';

  const { error: uploadError } = await client.storage.from(bucket).upload(objectPath, buffer, {
    contentType,
    cacheControl: '3600',
    upsert: false,
  });

  if (uploadError) {
    throw new Error(`Supabase Storage upload failed: ${uploadError.message}`);
  }

  const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
  return {
    publicUrl: data.publicUrl,
    bucket,
    objectPath,
  };
}
