import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ORIGIN: z.string().default('http://localhost:5173'),
  API_PREFIX: z.string().default('/api/v1'),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/reelbay?schema=public'),
  REDIS_URL: z.string().optional().default(''),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('reelbay-dev-access-secret-change-in-production-64chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('reelbay-dev-refresh-secret-change-in-production-64chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TMDB_READ_ACCESS_TOKEN: z.string().optional().default(''),
  TMDB_API_KEY: z.string().optional().default(''),
  TMDB_BASE_URL: z.string().url().default('https://api.themoviedb.org/3'),
  TMDB_IMAGE_BASE_URL: z.string().url().default('https://image.tmdb.org/t/p'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('noreply@reelbay.local'),
  USE_EMBEDDED_PG: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
  SUPABASE_SECRET_KEY: z.string().optional().default(''),
  SUPABASE_JWKS_URL: z.string().optional().default(''),
  SUPABASE_STORAGE_BUCKET: z.string().optional().default('reelbay-media'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

export const isTmdbConfigured = (): boolean =>
  Boolean(env.TMDB_READ_ACCESS_TOKEN.trim() || env.TMDB_API_KEY.trim());

export const isSupabaseStorageConfigured = (): boolean =>
  Boolean(env.SUPABASE_URL.trim() && env.SUPABASE_SECRET_KEY.trim());
