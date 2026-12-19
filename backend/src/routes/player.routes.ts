import { Router } from 'express';
import { authenticateOptional } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { providerService } from '../services/provider.service.js';
import { asyncHandler } from '../utils/errors.js';
import { telemetrySchema } from '../validators/schemas.js';

export const playerRouter = Router();

playerRouter.get(
  '/sources/movie/:movieId',
  asyncHandler(async (req, res) => {
    const sources = await providerService.getPlaybackSourcesForMovie(String(req.params.movieId));
    res.json({ sources });
  }),
);

playerRouter.get(
  '/sources/episode/:episodeId',
  asyncHandler(async (req, res) => {
    const sources = await providerService.getPlaybackSourcesForEpisode(String(req.params.episodeId));
    res.json({ sources });
  }),
);

playerRouter.post(
  '/telemetry',
  authenticateOptional,
  validate({ body: telemetrySchema }),
  asyncHandler(async (req, res) => {
    const source = await providerService.reportPlaybackTelemetry({
      sourceId: req.body.sourceId,
      status: req.body.status,
      errorMessage: req.body.errorMessage,
      userId: req.user?.id,
    });
    res.json({ source });
  }),
);
