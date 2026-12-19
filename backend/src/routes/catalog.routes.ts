import { Router } from 'express';
import { authenticateOptional, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { catalogService } from '../services/catalog.service.js';
import { asyncHandler } from '../utils/errors.js';
import { browseQuerySchema, reviewSchema } from '../validators/schemas.js';

export const catalogRouter = Router();

catalogRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await catalogService.getPublicSettings();
    res.json({ settings });
  }),
);

catalogRouter.get(
  '/taxonomies',
  asyncHandler(async (_req, res) => {
    const taxonomies = await catalogService.getTaxonomies();
    res.json(taxonomies);
  }),
);

catalogRouter.get(
  '/home',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const data = await catalogService.getHomeFeed(controller.signal);
    res.json(data);
  }),
);

catalogRouter.get(
  '/browse',
  authenticateOptional,
  validate({ query: browseQuerySchema }),
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const query = req.query as unknown as {
      type: 'ALL' | 'MOVIE' | 'TV';
      genre?: string;
      language?: string;
      country?: string;
      year?: number;
      minRating?: number;
      sort: 'popular' | 'latest' | 'top_rated' | 'trending';
      q?: string;
      kidsSafe?: boolean;
      page: number;
      limit: number;
    };
    const result = await catalogService.browseCatalog(query, req.user?.id, controller.signal);
    res.json(result);
  }),
);

catalogRouter.get(
  '/autocomplete',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const q = String(req.query.q ?? '');
    const items = await catalogService.autocomplete(q, controller.signal);
    res.json({ items });
  }),
);

catalogRouter.get(
  '/movies/:id',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const movie = await catalogService.getMovieDetail(String(req.params.id), controller.signal);
    res.json({ movie });
  }),
);

catalogRouter.get(
  '/tv/:id',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const series = await catalogService.getTvDetail(String(req.params.id), controller.signal);
    res.json({ series });
  }),
);

catalogRouter.get(
  '/tv/:id/season/:seasonNumber',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const seasonNumber = Math.max(1, Number(req.params.seasonNumber));
    const episodeNumber = req.query.episode ? Number(req.query.episode) : undefined;
    const data = await catalogService.getTvSeasonWithEpisodeSources(
      String(req.params.id),
      seasonNumber,
      episodeNumber,
      controller.signal,
    );
    res.json(data);
  }),
);

catalogRouter.get(
  '/calendar',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const calendar = await catalogService.getCalendar(controller.signal);
    res.json(calendar);
  }),
);

catalogRouter.get(
  '/person/:id',
  asyncHandler(async (req, res) => {
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const personId = Number(req.params.id);
    if (!Number.isInteger(personId) || personId <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid person ID required' } });
      return;
    }
    const person = await catalogService.getPerson(personId, controller.signal);
    res.json({ person });
  }),
);

catalogRouter.post(
  '/reviews',
  requireAuth,
  validate({ body: reviewSchema }),
  asyncHandler(async (req, res) => {
    const review = await catalogService.addReview(req.user!.id, req.body);
    res.status(201).json({ review });
  }),
);
