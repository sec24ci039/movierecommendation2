import type { UserRole } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

function sanitizeUser(user: {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  isSuspended: boolean;
  preferredLanguage: string;
  preferredSubtitle: string;
  autoplayNext: boolean;
  autoPreviewTrailer: boolean;
  defaultQuality: string;
  defaultPlaybackRate: number;
  createdAt: Date;
  role: { name: string };
}) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role.name as UserRole,
    isEmailVerified: user.isEmailVerified,
    preferredLanguage: user.preferredLanguage,
    preferredSubtitle: user.preferredSubtitle,
    autoplayNext: user.autoplayNext,
    autoPreviewTrailer: user.autoPreviewTrailer,
    defaultQuality: user.defaultQuality,
    defaultPlaybackRate: user.defaultPlaybackRate,
    createdAt: user.createdAt.toISOString(),
  };
}

export const authService = {
  async register(input: {
    email: string;
    username: string;
    password: string;
    displayName?: string;
    userAgent?: string;
    ipAddress?: string;
  }) {
    const emailNormalized = input.email.trim().toLowerCase();
    const usernameNormalized = input.username.trim().toLowerCase();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: emailNormalized }, { username: usernameNormalized }],
      },
    });
    if (existing) {
      throw new ConflictError(
        existing.email === emailNormalized
          ? 'Email is already registered'
          : 'Username is already taken',
      );
    }

    const userRole = await prisma.role.upsert({
      where: { name: 'USER' },
      update: {},
      create: { name: 'USER', description: 'Standard streaming platform viewer' },
    });

    const passwordHash = await hashPassword(input.password);
    const emailVerifyToken = generateOpaqueToken(24);

    const user = await prisma.user.create({
      data: {
        email: emailNormalized,
        username: usernameNormalized,
        displayName: input.displayName?.trim() || input.username.trim(),
        passwordHash,
        roleId: userRole.id,
        emailVerifyToken,
        lastActiveAt: new Date(),
      },
      include: { role: true },
    });

    const tokens = await this.createSession(user.id, user.email, user.role.name as UserRole, {
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  async login(input: {
    identifier: string;
    password: string;
    userAgent?: string;
    ipAddress?: string;
  }) {
    const normalized = input.identifier.trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized }, { username: normalized }],
      },
      include: { role: true },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email/username or password');
    }
    if (user.isSuspended) {
      throw new ForbiddenError('This account has been suspended');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email/username or password');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    const tokens = await this.createSession(user.id, user.email, user.role.name as UserRole, {
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  async createSession(
    userId: string,
    email: string,
    role: UserRole,
    meta: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthTokens> {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const placeholderHash = hashToken(generateOpaqueToken(24));

    const session = await prisma.session.create({
      data: {
        userId,
        refreshTokenHash: placeholderHash,
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt,
      },
    });

    const refreshToken = signRefreshToken({ sub: userId, sid: session.id });
    const accessToken = signAccessToken({ sub: userId, email, role });

    await prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: hashToken(refreshToken) },
    });

    return { accessToken, refreshToken };
  },

  async refresh(refreshToken: string, meta: { userAgent?: string; ipAddress?: string }) {
    let payload: ReturnType<typeof verifyRefreshToken>;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const session = await prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: { include: { role: true } } },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      session.refreshTokenHash !== tokenHash
    ) {
      throw new UnauthorizedError('Session is no longer valid');
    }

    if (session.user.isSuspended) {
      throw new ForbiddenError('Account is suspended');
    }

    // Rotate refresh token
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.createSession(
      session.user.id,
      session.user.email,
      session.user.role.name as UserRole,
      meta,
    );

    return {
      user: sanitizeUser(session.user),
      ...tokens,
    };
  },

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    try {
      const payload = verifyRefreshToken(refreshToken);
      await prisma.session.updateMany({
        where: { id: payload.sid },
        data: { revokedAt: new Date() },
      });
    } catch {
      // ignore invalid token during logout
    }
  },

  async requestEmailVerification(userId: string) {
    const token = generateOpaqueToken(24);
    const user = await prisma.user.update({
      where: { id: userId },
      data: { emailVerifyToken: token },
      select: { id: true, email: true, isEmailVerified: true },
    });
    return {
      sent: true,
      email: user.email,
      // Token returned in non-production for automated verification testing
      ...(process.env.NODE_ENV !== 'production' ? { verificationToken: token } : {}),
    };
  },

  async verifyEmail(token: string) {
    const user = await prisma.user.findFirst({
      where: { emailVerifyToken: token },
      include: { role: true },
    });
    if (!user) {
      throw new BadRequestError('Invalid or expired email verification token');
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true, emailVerifyToken: null },
      include: { role: true },
    });
    return sanitizeUser(updated);
  },

  async forgotPassword(email: string) {
    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user) {
      return {
        message: 'If an account exists for that email, a password reset link has been prepared.',
      };
    }
    const token = generateOpaqueToken(24);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: hashToken(token),
        resetPasswordExpiry: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    return {
      message: 'If an account exists for that email, a password reset link has been prepared.',
      ...(process.env.NODE_ENV !== 'production' ? { resetToken: token } : {}),
    };
  },

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = hashToken(token);
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: tokenHash,
        resetPasswordExpiry: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestError('Invalid or expired password reset token');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetPasswordToken: null,
        resetPasswordExpiry: null,
      },
    });

    await prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { reset: true };
  },

  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });
    if (!user) throw new NotFoundError('User not found');
    return sanitizeUser(user);
  },

  async updateProfile(
    userId: string,
    data: {
      displayName?: string;
      avatarUrl?: string | null;
      preferredLanguage?: string;
      preferredSubtitle?: string;
      autoplayNext?: boolean;
      autoPreviewTrailer?: boolean;
      defaultQuality?: string;
      defaultPlaybackRate?: number;
    },
  ) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      include: { role: true },
    });
    return sanitizeUser(updated);
  },
};
