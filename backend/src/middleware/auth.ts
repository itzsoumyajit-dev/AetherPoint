import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { verifyToken, type AuthPayload } from '../lib/security.js';
import { HttpError } from './error.js';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new HttpError(401, 'Authentication required.');
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new HttpError(401, 'Authentication token missing.');
    }

    let payload: AuthPayload;
    try {
      payload = verifyToken(token);
    } catch {
      throw new HttpError(401, 'Invalid or expired session token.');
    }

    if (payload.role === 'ADMIN') {
      const admin = await prisma.admin.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, email: true },
      });
      if (!admin) {
        throw new HttpError(401, 'Admin account no longer exists.');
      }
      req.auth = { ...payload, name: admin.name, email: admin.email };
    } else if (payload.role === 'USER') {
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, email: true, isActive: true },
      });
      if (!user || !user.isActive) {
        throw new HttpError(401, 'User account is inactive or unavailable.');
      }
      req.auth = { ...payload, name: user.name, email: user.email };
    } else {
      throw new HttpError(403, 'Unrecognized role.');
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    return next(new HttpError(401, 'Authentication required.'));
  }
  if (req.auth.role !== 'ADMIN') {
    return next(new HttpError(403, 'Administrator privileges required for this action.'));
  }
  next();
}

export function requireUser(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    return next(new HttpError(401, 'Authentication required.'));
  }
  if (req.auth.role !== 'USER') {
    return next(new HttpError(403, 'This endpoint is restricted to verified user accounts.'));
  }
  next();
}
