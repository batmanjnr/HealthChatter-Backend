import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';

const getEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

// Cached across requests — createRemoteJWKSet handles its own key refresh/caching.
const jwks = createRemoteJWKSet(new URL(getEnv('SUPABASE_JWKS_URL')));

interface SupabaseAccessTokenClaims {
  sub: string;
  email?: string;
  user_metadata?: {
    role?: string;
    name?: string;
  };
}

const isRole = (value: unknown): value is Role => value === 'PATIENT' || value === 'DOCTOR';

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Missing or malformed Authorization header'));
  }
  const token = header.slice('Bearer '.length);

  let claims: SupabaseAccessTokenClaims;
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `${getEnv('SUPABASE_URL')}/auth/v1`,
      audience: 'authenticated',
    });
    claims = payload as SupabaseAccessTokenClaims;
  } catch {
    return next(new ApiError(401, 'Invalid or expired token'));
  }

  const role = claims.user_metadata?.role;
  if (!isRole(role)) {
    return next(
      new ApiError(403, 'This account has no valid role (PATIENT or DOCTOR) assigned'),
    );
  }

  const email = claims.email ?? `${claims.sub}@unknown.local`;

  // The overwhelming majority of requests are from an already-provisioned
  // user, so check with a plain read first — an upsert on every request
  // would mean a write (and its round trip) on every single API call, not
  // just the first one. Only fall back to provisioning when the row is
  // genuinely missing.
  let user = await prisma.user.findUnique({ where: { id: claims.sub } });

  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          id: claims.sub,
          email,
          name: claims.user_metadata?.name ?? claims.email ?? 'Unknown',
          role,
        },
      });
    } catch (err) {
      const isDuplicateEmail =
        typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
      if (!isDuplicateEmail) {
        throw err;
      }
      // A local row already exists for this email under a different id — the
      // Supabase account behind it was likely deleted and recreated (same
      // email, new auth user id). Adopt the new id onto the existing row
      // instead of failing; every FK to User cascades on update, so the
      // account's appointments/messages/etc. stay attached.
      user = await prisma.user.update({
        where: { email },
        data: { id: claims.sub },
      });
    }
  }

  req.user = { id: user.id, role: user.role };
  next();
};

export const requireRole = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Insufficient permissions for this action'));
    }
    next();
  };
};
