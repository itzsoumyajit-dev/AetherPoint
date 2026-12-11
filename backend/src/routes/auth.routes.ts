import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signToken, verifySecret } from '../lib/security.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';

export const authRouter = Router();

const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(4, 'Password is required'),
});

const userVerifySchema = z.object({
  userId: z.string().uuid('Valid user selection is required'),
  pin: z.string().trim().min(4, 'Verification PIN/passcode is required').max(64),
});

authRouter.post(
  '/admin/login',
  asyncHandler(async (req, res) => {
    const { email, password } = adminLoginSchema.parse(req.body);
    const admin = await prisma.admin.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!admin) {
      throw new HttpError(401, 'Invalid administrator credentials.');
    }

    const valid = await verifySecret(password, admin.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid administrator credentials.');
    }

    await prisma.auditLog.create({
      data: {
        action: 'ADMIN_LOGIN',
        entityType: 'Auth',
        entityId: admin.id,
        actorType: 'ADMIN',
        adminId: admin.id,
        reason: 'Administrator signed in',
        ipAddress: req.ip ?? null,
      },
    });

    const token = signToken({
      sub: admin.id,
      role: 'ADMIN',
      name: admin.name,
      email: admin.email,
    });

    res.json({
      token,
      actor: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: 'ADMIN',
        adminRole: admin.role,
      },
    });
  })
);

/**
 * Public search returning only minimal non-sensitive identity stubs so normal
 * users can locate their name before completing PIN identity verification.
 */
authRouter.get(
  '/users/search',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        ...(q
          ? {
              name: { contains: q, mode: 'insensitive' },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
      take: 20,
    });

    res.json({ users });
  })
);

authRouter.post(
  '/user/verify',
  asyncHandler(async (req, res) => {
    const { userId, pin } = userVerifySchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new HttpError(401, 'Account is unavailable or deactivated.');
    }

    const valid = await verifySecret(pin, user.pinHash);
    if (!valid) {
      throw new HttpError(401, 'Identity verification failed. Incorrect PIN/passcode.');
    }

    await prisma.auditLog.create({
      data: {
        action: 'USER_VERIFIED',
        entityType: 'Auth',
        entityId: user.id,
        actorType: 'USER',
        targetUserId: user.id,
        reason: 'User completed identity verification',
        ipAddress: req.ip ?? null,
      },
    });

    const token = signToken({
      sub: user.id,
      role: 'USER',
      name: user.name,
      email: user.email,
    });

    res.json({
      token,
      actor: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'USER',
      },
    });
  })
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    if (auth.role === 'ADMIN') {
      const admin = await prisma.admin.findUnique({
        where: { id: auth.sub },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!admin) throw new HttpError(401, 'Session invalid.');
      res.json({
        actor: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: 'ADMIN',
          adminRole: admin.role,
        },
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive) throw new HttpError(401, 'Session invalid.');

    res.json({
      actor: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'USER',
      },
    });
  })
);
