import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { playerRouter } from './routes/player.routes.js';
import { tmdbRouter } from './routes/tmdb.routes.js';
import { userRouter } from './routes/user.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  const configuredOrigins = env.APP_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://www.youtube.com', 'https://s.ytimg.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://image.tmdb.org', 'https://*.tmdb.org', 'https://*.supabase.co'],
          mediaSrc: ["'self'", 'blob:', 'https:'],
          frameSrc: [
            "'self'",
            'https://www.youtube-nocookie.com',
            'https://www.youtube.com',
            'https://player.vimeo.com',
            'https://www.dailymotion.com',
            'https://iframe.videodelivery.net',
          ],
          connectSrc: ["'self'", ...configuredOrigins, 'https://api.themoviedb.org', 'https://*.supabase.co'],
        },
      },
    }),
  );

  const allowedOrigins = new Set([
    ...configuredOrigins,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
  ]);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin) || env.NODE_ENV === 'test') {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Rate limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 5000 : 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 500 : 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
      },
    },
  });

  // Static demo media and local SVG artwork
  const mediaDir = path.resolve(process.cwd(), 'public/media');
  app.use(
    '/media',
    express.static(mediaDir, {
      setHeaders(res, filePath) {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        if (filePath.endsWith('.vtt')) {
          res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
        } else if (filePath.endsWith('.m3u8')) {
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        }
      },
    }),
  );

  const prefix = env.API_PREFIX;
  app.use(`${prefix}/health`, healthRouter);
  app.use(`${prefix}/auth`, authLimiter, authRouter);
  app.use(`${prefix}/tmdb`, apiLimiter, tmdbRouter);
  app.use(`${prefix}/catalog`, apiLimiter, catalogRouter);
  app.use(`${prefix}/user`, apiLimiter, userRouter);
  app.use(`${prefix}/player`, apiLimiter, playerRouter);
  app.use(`${prefix}/admin`, apiLimiter, adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
