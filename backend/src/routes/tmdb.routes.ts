import { Router } from 'express';
import { tmdbService } from '../services/tmdb.service.js';
import { asyncHandler } from '../utils/errors.js';

export const tmdbRouter = Router();

tmdbRouter.get('/status', (_req, res) => {
  res.json(tmdbService.getStatus());
});

tmdbRouter.get(
  '/feeds/:feed',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());

    const feed = req.params.feed as Parameters<typeof tmdbService.getList>[0];
    const page = Math.max(1, Number(req.query.page ?? 1));
    const allowedFeeds = new Set([
      'trending_day',
      'trending_week',
      'popular_movies',
      'top_rated_movies',
      'upcoming_movies',
      'now_playing_movies',
      'popular_tv',
      'top_rated_tv',
      'tamil_movies',
      'hindi_movies',
      'telugu_movies',
      'malayalam_movies',
      'kannada_movies',
      'english_movies',
      'korean_dramas',
      'anime',
    ]);

    if (!allowedFeeds.has(feed)) {
      res.status(400).json({ error: { code: 'INVALID_FEED', message: 'Unsupported TMDB feed' } });
      return;
    }

    const result = await tmdbService.getList(feed, page, controller.signal);
    if (!result) {
      res.json({
        ...tmdbService.getStatus(),
        items: [],
        page,
        totalPages: 1,
        totalResults: 0,
      });
      return;
    }

    res.json({
      ...result,
      configured: true,
    });
  }),
);
