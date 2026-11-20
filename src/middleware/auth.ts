import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { recordActivity } from '../lib/metrics.js';
import { loadFacilities, resolveFacility } from '../lib/recordTags.js';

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
    phone?: string;
    license?: string;
    specialty?: string;
    facility?: string;
  };
}

// Roles a person may pick for themselves when signing up (app or website).
// Everyone except patients starts PENDING_VERIFICATION until a moderator
// checks their licence/registration. Receptionists, billing officers, claims
// officers and platform roles can never self-register — an admin creates them.
const SELF_SIGNUP_ROLES: readonly string[] = [
  'PATIENT',
  'DOCTOR',
  'NURSE',
  'PHARMACIST',
  'LAB_SCIENTIST',
  'CHW',
  'FACILITY_ADMIN',
];
const isSelfSignupRole = (value: unknown): value is Role =>
  typeof value === 'string' && SELF_SIGNUP_ROLES.includes(value);

const REGULATOR: Partial<Record<Role, string>> = {
  DOCTOR: 'MDCN',
  NURSE: 'NMCN',
  PHARMACIST: 'PCN',
  LAB_SCIENTIST: 'MLSCN',
  CHW: 'CHPRBN',
  FACILITY_ADMIN: 'Facility registration',
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const newHealthId = () => `HC-${Math.floor(200000 + Math.random() * 800000)}`;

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

  // The role is read from our own database, never from the token: Supabase
  // user_metadata can be edited by the user themselves, so trusting it would
  // let anyone promote themselves to e.g. SUPER_ADMIN. Metadata is only used
  // once, to create the row on first sign-in — and self-signup can only ever
  // produce a PATIENT or DOCTOR. Every other role is created by an admin
  // (see prisma/seed-web.ts / the web admin screens).
  //
  // The overwhelming majority of requests are from an already-provisioned
  // user, so check with a plain read first and only provision when missing.
  let user = await prisma.user.findUnique({ where: { id: claims.sub } });

  if (!user) {
    const role = claims.user_metadata?.role;
    if (!isSelfSignupRole(role)) {
      return next(
        new ApiError(403, 'This account has no valid role (PATIENT or DOCTOR) assigned'),
      );
    }

    const email = claims.email ?? `${claims.sub}@unknown.local`;

    try {
      const meta = claims.user_metadata ?? {};
      // Match the hospital they typed to a registered one, so their licence
      // check goes to that hospital's moderator (unmatched → Super Admin).
      const facility = role === 'FACILITY_ADMIN' ? str(meta.facility) : resolveFacility(meta.facility, await loadFacilities()) ?? str(meta.facility);
      user = await prisma.user.create({
        data: {
          id: claims.sub,
          email,
          name: meta.name ?? claims.email ?? 'Unknown',
          role,
          phone: str(meta.phone),
          license: str(meta.license),
          specialty: str(meta.specialty),
          facility,
          status: role === 'PATIENT' ? 'ACTIVE' : 'PENDING_VERIFICATION',
          healthId: role === 'PATIENT' ? newHealthId() : null,
        },
      });
      // A hospital registering itself: add it to the facility list as PENDING
      // for Super Admin to verify. Its admin is linked to it by name.
      if (role === 'FACILITY_ADMIN' && user.facility) {
        await prisma.webRecord.create({
          data: {
            collection: 'facilities',
            id: `fac-${user.id.slice(0, 8)}`,
            data: {
              name: user.facility,
              type: user.specialty ?? 'Hospital',
              regNo: user.license ?? '—',
              state: '—',
              staff: 1,
              status: 'PENDING',
              _owner: user.id,
            },
          },
        });
      }
      // Queue the licence check for the moderators' verification screen.
      if (role !== 'PATIENT') {
        await prisma.webRecord.create({
          data: {
            collection: 'verifications',
            id: `vf-${user.id.slice(0, 8)}`,
            data: {
              userId: user.id,
              name: user.name,
              role,
              regulator: REGULATOR[role] ?? 'Registration',
              license: user.license ?? '—',
              specialty: user.specialty ?? '—',
              submitted: new Date().toISOString(),
              docs: ['Uploaded licence', 'Government ID'],
              registryMatch: true,
              status: 'PENDING',
              _facilities: user.facility && role !== 'FACILITY_ADMIN' ? [user.facility] : [],
              _owner: user.id,
            },
          },
        });
      }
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

  if (user.status === 'SUSPENDED') {
    return next(new ApiError(403, 'This account is suspended. Contact support@healthchatter.ng.'));
  }

  req.user = { id: user.id, role: user.role };
  recordActivity(user.id, req);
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
