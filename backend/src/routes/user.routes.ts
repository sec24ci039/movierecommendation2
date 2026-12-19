import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { userService } from '../services/user.service.js';
import { asyncHandler } from '../utils/errors.js';
import { toggleMediaSchema, viewerProfileSchema, watchProgressSchema } from '../validators/schemas.js';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get(
  '/watchlist',
  asyncHandler(async (req, res) => {
    const items = await userService.getWatchlist(req.user!.id);
    res.json({ items });
  }),
);

userRouter.post(
  '/watchlist/toggle',
  validate({ body: toggleMediaSchema }),
  asyncHandler(async (req, res) => {
    const result = await userService.toggleWatchlist(req.user!.id, req.body);
    res.json(result);
  }),
);

userRouter.get(
  '/favourites',
  asyncHandler(async (req, res) => {
    const items = await userService.getFavourites(req.user!.id);
    res.json({ items });
  }),
);

userRouter.post(
  '/favourites/toggle',
  validate({ body: toggleMediaSchema }),
  asyncHandler(async (req, res) => {
    const result = await userService.toggleFavourite(req.user!.id, req.body);
    res.json(result);
  }),
);

userRouter.get(
  '/continue-watching',
  asyncHandler(async (req, res) => {
    const items = await userService.getContinueWatching(req.user!.id);
    res.json({ items });
  }),
);

userRouter.post(
  '/progress',
  validate({ body: watchProgressSchema }),
  asyncHandler(async (req, res) => {
    const progress = await userService.upsertWatchProgress(req.user!.id, req.body);
    res.json({ progress });
  }),
);

userRouter.get(
  '/history',
  asyncHandler(async (req, res) => {
    const items = await userService.getWatchHistory(req.user!.id);
    res.json({ items });
  }),
);

userRouter.post(
  '/history',
  validate({ body: toggleMediaSchema }),
  asyncHandler(async (req, res) => {
    const item = await userService.recordWatchHistory(req.user!.id, req.body);
    res.status(201).json({ item });
  }),
);

userRouter.delete(
  '/history',
  asyncHandler(async (req, res) => {
    const result = await userService.clearWatchHistory(req.user!.id);
    res.json(result);
  }),
);

userRouter.get(
  '/search-history',
  asyncHandler(async (req, res) => {
    const items = await userService.getSearchHistory(req.user!.id);
    res.json({ items });
  }),
);

userRouter.post(
  '/sync',
  asyncHandler(async (req, res) => {
    const result = await userService.syncGuestState(req.user!.id, req.body ?? {});
    res.json(result);
  }),
);

userRouter.get(
  '/profiles',
  asyncHandler(async (req, res) => {
    const profiles = await userService.getProfiles(req.user!.id);
    res.json({ profiles });
  }),
);

userRouter.post(
  '/profiles',
  validate({ body: viewerProfileSchema }),
  asyncHandler(async (req, res) => {
    const profile = await userService.createProfile(req.user!.id, req.body);
    res.status(201).json({ profile });
  }),
);

userRouter.patch(
  '/profiles/:id',
  validate({ body: viewerProfileSchema.partial() }),
  asyncHandler(async (req, res) => {
    const profile = await userService.updateProfile(req.user!.id, String(req.params.id), req.body);
    res.json({ profile });
  }),
);

userRouter.delete(
  '/profiles/:id',
  asyncHandler(async (req, res) => {
    const result = await userService.deleteProfile(req.user!.id, String(req.params.id));
    res.json(result);
  }),
);
