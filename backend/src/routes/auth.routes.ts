import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../utils/errors.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/schemas.js';

export const authRouter = Router();

function setAuthCookies(res: import('express').Response, accessToken: string, refreshToken: string) {
  const baseOpts = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  } as const;

  res.cookie('reelbay_access_token', accessToken, {
    ...baseOpts,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('reelbay_refresh_token', refreshToken, {
    ...baseOpts,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

authRouter.post(
  '/register',
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.register({
      ...req.body,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json(result);
  }),
);

authRouter.post(
  '/login',
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.login({
      ...req.body,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json(result);
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshToken =
      (req.body?.refreshToken as string | undefined) ??
      (req.cookies?.reelbay_refresh_token as string | undefined);
    if (!refreshToken) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Refresh token required' } });
      return;
    }
    const result = await authService.refresh(refreshToken, {
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json(result);
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const refreshToken =
      (req.body?.refreshToken as string | undefined) ??
      (req.cookies?.reelbay_refresh_token as string | undefined);
    await authService.logout(refreshToken);
    res.clearCookie('reelbay_access_token', { path: '/' });
    res.clearCookie('reelbay_refresh_token', { path: '/' });
    res.json({ loggedOut: true });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.getMe(req.user!.id);
    res.json({ user });
  }),
);

authRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(req.user!.id, req.body);
    res.json({ user });
  }),
);

authRouter.post(
  '/verify-email/request',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await authService.requestEmailVerification(req.user!.id);
    res.json(result);
  }),
);

authRouter.post(
  '/verify-email/confirm',
  validate({ body: verifyEmailSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.verifyEmail(req.body.token);
    res.json({ user, verified: true });
  }),
);

authRouter.post(
  '/forgot-password',
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body.email);
    res.json(result);
  }),
);

authRouter.post(
  '/reset-password',
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body.token, req.body.password);
    res.json(result);
  }),
);
