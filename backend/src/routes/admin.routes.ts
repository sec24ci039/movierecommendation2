import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { isSupabaseStorageConfigured } from '../config/env.js';
import { adminService } from '../services/admin.service.js';
import { healthMonitorService } from '../services/healthMonitor.service.js';
import { providerService } from '../services/provider.service.js';
import { uploadToSupabaseStorage } from '../services/supabaseStorageService.js';
import { asyncHandler } from '../utils/errors.js';
import {
  adminAssignSourceSchema,
  adminEpisodeSchema,
  adminMovieSchema,
  adminProviderSchema,
  adminSeriesSchema,
  adminSettingsSchema,
} from '../validators/schemas.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const stats = await adminService.getDashboardStats();
    res.json(stats);
  }),
);

// Movies
adminRouter.get(
  '/movies',
  asyncHandler(async (req, res) => {
    const movies = await adminService.listMovies(req.query.q ? String(req.query.q) : undefined);
    res.json({ movies });
  }),
);

adminRouter.post(
  '/movies',
  validate({ body: adminMovieSchema }),
  asyncHandler(async (req, res) => {
    const movie = await adminService.createMovie(req.user!.id, req.body);
    res.status(201).json({ movie });
  }),
);

adminRouter.post(
  '/movies/import-tmdb',
  asyncHandler(async (req, res) => {
    const tmdbId = Number(req.body?.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid tmdbId is required' } });
      return;
    }
    const movie = await adminService.importMovieFromTmdb(req.user!.id, tmdbId);
    res.status(201).json({ movie });
  }),
);

adminRouter.post(
  '/movies/sync-trending',
  asyncHandler(async (req, res) => {
    const result = await adminService.importTrendingFromTmdb(req.user!.id);
    res.status(201).json(result);
  }),
);

adminRouter.patch(
  '/movies/:id',
  asyncHandler(async (req, res) => {
    const movie = await adminService.updateMovie(req.user!.id, String(req.params.id), req.body);
    res.json({ movie });
  }),
);

adminRouter.delete(
  '/movies/:id',
  asyncHandler(async (req, res) => {
    const result = await adminService.deleteMovie(req.user!.id, String(req.params.id));
    res.json(result);
  }),
);

// TV Series & Episodes
adminRouter.get(
  '/series',
  asyncHandler(async (req, res) => {
    const series = await adminService.listSeries(req.query.q ? String(req.query.q) : undefined);
    res.json({ series });
  }),
);

adminRouter.post(
  '/series',
  validate({ body: adminSeriesSchema }),
  asyncHandler(async (req, res) => {
    const series = await adminService.createSeries(req.user!.id, req.body);
    res.status(201).json({ series });
  }),
);

adminRouter.post(
  '/series/import-tmdb',
  asyncHandler(async (req, res) => {
    const tmdbId = Number(req.body?.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid tmdbId is required' } });
      return;
    }
    const series = await adminService.importSeriesFromTmdb(req.user!.id, tmdbId);
    res.status(201).json({ series });
  }),
);

adminRouter.post(
  '/series/:id/episodes',
  validate({ body: adminEpisodeSchema }),
  asyncHandler(async (req, res) => {
    const episode = await adminService.createSeasonAndEpisode(req.user!.id, String(req.params.id), req.body);
    res.status(201).json({ episode });
  }),
);

adminRouter.delete(
  '/series/:id',
  asyncHandler(async (req, res) => {
    const result = await adminService.deleteSeries(req.user!.id, String(req.params.id));
    res.json(result);
  }),
);

// Providers & Sources
adminRouter.get(
  '/providers',
  asyncHandler(async (_req, res) => {
    const providers = await adminService.listProviders();
    res.json({ providers });
  }),
);

adminRouter.post(
  '/providers',
  validate({ body: adminProviderSchema }),
  asyncHandler(async (req, res) => {
    const provider = await adminService.createProvider(req.user!.id, req.body);
    res.status(201).json({ provider });
  }),
);

adminRouter.patch(
  '/providers/:id',
  asyncHandler(async (req, res) => {
    const provider = await adminService.updateProvider(req.user!.id, String(req.params.id), req.body);
    res.json({ provider });
  }),
);

adminRouter.post(
  '/providers/health-sweep',
  asyncHandler(async (req, res) => {
    const result = await healthMonitorService.runProviderHealthSweep();
    await adminService.logAction(req.user!.id, 'PROVIDER_HEALTH_SWEEP', 'PROVIDER', undefined, result as unknown as Record<string, unknown>);
    res.json(result);
  }),
);

const ALLOWED_UPLOAD_EXT = new Set(['.mp4', '.webm', '.m3u8', '.vtt', '.srt']);

adminRouter.post(
  '/media/upload',
  express.raw({ type: '*/*', limit: '50mb' }),
  asyncHandler(async (req, res) => {
    const rawName = String(req.headers['x-file-name'] ?? 'upload.mp4');
    const ext = path.extname(rawName).toLowerCase();
    if (!ALLOWED_UPLOAD_EXT.has(ext)) {
      res.status(400).json({
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Allowed extensions: .mp4, .webm, .m3u8, .vtt, .srt',
        },
      });
      return;
    }
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? '');
    if (buf.length === 0) {
      res.status(400).json({ error: { code: 'EMPTY_FILE', message: 'File body is empty' } });
      return;
    }
    const safeBase = path
      .basename(rawName, ext)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .slice(0, 48);
    const finalName = `${safeBase || 'media'}-${Date.now()}${ext}`;

    if (isSupabaseStorageConfigured()) {
      const uploaded = await uploadToSupabaseStorage(finalName, ext, buf);
      await adminService.logAction(req.user!.id, 'UPLOAD_MEDIA_ASSET', 'MEDIA', finalName, {
        bytes: buf.length,
        storage: 'supabase',
        bucket: uploaded.bucket,
      });
      res.status(201).json({
        url: uploaded.publicUrl,
        fileName: finalName,
        bytes: buf.length,
        storage: 'supabase',
      });
      return;
    }

    const uploadsDir = path.resolve(process.cwd(), 'public/media/uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, finalName), buf);
    await adminService.logAction(req.user!.id, 'UPLOAD_MEDIA_ASSET', 'MEDIA', finalName, {
      bytes: buf.length,
      storage: 'local',
    });
    res.status(201).json({
      url: `/media/uploads/${finalName}`,
      fileName: finalName,
      bytes: buf.length,
      storage: 'local',
    });
  }),
);

adminRouter.delete(
  '/providers/:id',
  asyncHandler(async (req, res) => {
    const result = await adminService.deleteProvider(req.user!.id, String(req.params.id));
    res.json(result);
  }),
);

adminRouter.get(
  '/sources',
  asyncHandler(async (req, res) => {
    const sources = await adminService.listSources({
      movieId: req.query.movieId ? String(req.query.movieId) : undefined,
      episodeId: req.query.episodeId ? String(req.query.episodeId) : undefined,
      providerId: req.query.providerId ? String(req.query.providerId) : undefined,
    });
    res.json({ sources });
  }),
);

adminRouter.post(
  '/sources',
  validate({ body: adminAssignSourceSchema }),
  asyncHandler(async (req, res) => {
    const source = await adminService.assignSource(req.user!.id, req.body);
    res.status(201).json({ source });
  }),
);

adminRouter.post(
  '/sources/:id/verify',
  asyncHandler(async (req, res) => {
    const result = await providerService.verifySourceHealth(String(req.params.id));
    res.json(result);
  }),
);

adminRouter.delete(
  '/sources/:id',
  asyncHandler(async (req, res) => {
    const result = await adminService.deleteSource(req.user!.id, String(req.params.id));
    res.json(result);
  }),
);

// Users & Logs
adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const users = await adminService.listUsers(req.query.q ? String(req.query.q) : undefined);
    res.json({ users });
  }),
);

adminRouter.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await adminService.updateUserStatus(req.user!.id, String(req.params.id), req.body);
    res.json({ user });
  }),
);

adminRouter.get(
  '/logs',
  asyncHandler(async (_req, res) => {
    const logs = await adminService.getAdminLogs();
    res.json({ logs });
  }),
);

// Taxonomies & Settings
adminRouter.post(
  '/genres',
  asyncHandler(async (req, res) => {
    const genre = await adminService.upsertGenre(req.user!.id, String(req.body.name), req.body.mediaType);
    res.status(201).json({ genre });
  }),
);

adminRouter.post(
  '/languages',
  asyncHandler(async (req, res) => {
    const language = await adminService.upsertLanguage(
      req.user!.id,
      String(req.body.code),
      String(req.body.name),
      req.body.isFeatured ?? true,
    );
    res.status(201).json({ language });
  }),
);

adminRouter.put(
  '/settings',
  validate({ body: adminSettingsSchema }),
  asyncHandler(async (req, res) => {
    const settings = await adminService.updateSettings(req.user!.id, req.body);
    res.json({ settings });
  }),
);
