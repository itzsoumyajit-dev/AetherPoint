import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  sub: string;
  role: 'ADMIN' | 'USER';
  name: string;
  email: string;
}

const BCRYPT_ROUNDS = 10;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be configured with at least 16 characters in production.');
    }
    return 'aetherpoint-dev-secret-change-in-production-2026';
  }
  return secret;
}

export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signToken(payload: AuthPayload): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN || '12h') as jwt.SignOptions['expiresIn'];
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded.sub || !decoded.role) {
    throw new Error('Malformed authentication token');
  }
  return decoded as AuthPayload;
}
