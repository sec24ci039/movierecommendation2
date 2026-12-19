import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { isSupabaseStorageConfigured, isTmdbConfigured } from '../config/env.js';
import { asyncHandler } from '../utils/errors.js';

export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    let dbOk = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }

    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      service: 'reelbay-api',
      database: dbOk ? 'connected' : 'disconnected',
      tmdbConfigured: isTmdbConfigured(),
      supabaseStorageConfigured: isSupabaseStorageConfigured(),
      timestamp: new Date().toISOString(),
    });
  }),
);
