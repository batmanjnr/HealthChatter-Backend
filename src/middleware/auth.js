import { createRemoteJWKSet, jwtVerify } from 'jose';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
const getEnv = (name) => {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set`);
    }
    return value;
};
// Cached across requests — createRemoteJWKSet handles its own key refresh/caching.
const jwks = createRemoteJWKSet(new URL(getEnv('SUPABASE_JWKS_URL')));
const isRole = (value) => value === 'PATIENT' || value === 'DOCTOR';
export const authenticate = async (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
        return next(new ApiError(401, 'Missing or malformed Authorization header'));
    }
    const token = header.slice('Bearer '.length);
    let claims;
    try {
        const { payload } = await jwtVerify(token, jwks, {
            issuer: `${getEnv('SUPABASE_URL')}/auth/v1`,
            audience: 'authenticated',
        });
        claims = payload;
    }
    catch {
        return next(new ApiError(401, 'Invalid or expired token'));
    }
    const role = claims.user_metadata?.role;
    if (!isRole(role)) {
        return next(new ApiError(403, 'This account has no valid role (PATIENT or DOCTOR) assigned'));
    }
    const email = claims.email ?? `${claims.sub}@unknown.local`;
    // First authenticated request provisions the local User row; Supabase Auth
    // remains the source of truth for the account itself.
    let user;
    try {
        user = await prisma.user.upsert({
            where: { id: claims.sub },
            update: {},
            create: {
                id: claims.sub,
                email,
                name: claims.user_metadata?.name ?? claims.email ?? 'Unknown',
                role,
            },
        });
    }
    catch (err) {
        const isDuplicateEmail = typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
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
    req.user = { id: user.id, role: user.role };
    next();
};
export const requireRole = (...roles) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new ApiError(401, 'Not authenticated'));
        }
        if (!roles.includes(req.user.role)) {
            return next(new ApiError(403, 'Insufficient permissions for this action'));
        }
        next();
    };
};
//# sourceMappingURL=auth.js.map