import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  isSuspended: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.reelbay_access_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

async function resolveUserFromRequest(req: Request): Promise<AuthenticatedUser | null> {
  const token = extractToken(req);
  if (!token) return null;

  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });
    if (!user || user.isSuspended) return null;

    // Throttled activity update (once every 5 minutes)
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (!user.lastActiveAt || user.lastActiveAt < fiveMinAgo) {
      prisma.user
        .update({
          where: { id: user.id },
          data: { lastActiveAt: new Date() },
        })
        .catch(() => undefined);
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      role: user.role.name as UserRole,
      isEmailVerified: user.isEmailVerified,
      isSuspended: user.isSuspended,
    };
  } catch {
    return null;
  }
}

export async function authenticateOptional(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  req.user = (await resolveUserFromRequest(req)) ?? undefined;
  next();
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  req.user = user;
  next();
}

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const user = req.user ?? (await resolveUserFromRequest(req));
  if (!user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (user.role !== 'ADMIN') {
    next(new ForbiddenError('Administrator privileges required'));
    return;
  }
  req.user = user;
  next();
}
