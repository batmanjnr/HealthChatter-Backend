import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Prisma, Role, User } from '../../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { createAuthUser } from '../lib/authAdmin.js';
import { COLLECTIONS, PLATFORM, isOwnRecord, namesSomeoneElse, ownsRow, staffCanSee, type Viewer } from '../lib/webCollections.js';
import { loadDoctorIds, loadFacilities, tagsFor } from '../lib/recordTags.js';
import { notifyForChange } from '../lib/notify.js';
import { ApiError } from '../utils/ApiError.js';

/*
 * API for the Healthchatter website. Patients and doctors use the same
 * accounts here as on the mobile app (one Supabase project, one database).
 *
 *   GET    /web/me                      the signed-in account
 *   PATCH  /web/me                      update own name / phone
 *   GET    /web/collections/:name       rows the caller may see
 *   POST   /web/collections/:name       add a row
 *   PATCH  /web/collections/:name/:id   update a row
 *   DELETE /web/collections/:name/:id   remove a row
 *
 * The special collection `accounts` is backed by the real User table.
 */

const ROLES: readonly Role[] = [
  'PATIENT', 'DOCTOR', 'NURSE', 'CHW', 'RECEPTIONIST', 'PHARMACIST', 'LAB_SCIENTIST',
  'BILLING_OFFICER', 'FACILITY_ADMIN', 'CLAIMS_OFFICER', 'MODERATOR', 'COMPLIANCE_OFFICER',
  'SUPER_ADMIN',
];

/* The account as the website expects it (null fields dropped). */
function toAccount(u: User) {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    email: u.email,
    phone: u.phone ?? '',
    status: u.status,
    ...(u.facility && { facility: u.facility }),
    ...(u.specialty && { specialty: u.specialty }),
    ...(u.license && { license: u.license }),
    ...(u.payer && { payer: u.payer }),
    ...(u.healthId && { healthId: u.healthId }),
  };
}

async function viewer(req: Request): Promise<Viewer & { user: User }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  // A patient's chart in the `patients` collection is linked by userId, so
  // rows that reference it (patientId) stay theirs even if they rename.
  let patientRecordId: string | null = null;
  if (user.role === 'PATIENT') {
    const rec = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "WebRecord" WHERE collection = 'patients' AND data->>'userId' = ${user.id} LIMIT 1`;
    patientRecordId = rec[0]?.id ?? null;
  }
  return { id: user.id, name: user.name, role: user.role, facility: user.facility, payer: user.payer, user, patientRecordId };
}

function assertActive(v: { user: User }) {
  if (v.user.status !== 'ACTIVE') throw new ApiError(403, 'Your account is awaiting verification');
}

const param = (req: Request, key: string): string => {
  const v = req.params[key];
  if (typeof v !== 'string' || !v) throw new ApiError(400, `Missing ${key}`);
  return v;
};

/* ---------------- /web/me ---------------- */

export const getMe = async (req: Request, res: Response) => {
  let { user } = await viewer(req);
  // Patients created on the mobile app before the website existed have no
  // Health ID yet — give them one the first time they open the website.
  if (user.role === 'PATIENT' && !user.healthId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { healthId: `HC-${Math.floor(200000 + Math.random() * 800000)}` },
    });
  }
  res.json(toAccount(user));
};

export const updateMe = async (req: Request, res: Response) => {
  const { name, phone } = req.body ?? {};
  const data: Prisma.UserUpdateInput = {};
  if (typeof name === 'string' && name.trim()) data.name = name.trim();
  if (typeof phone === 'string') data.phone = phone.trim();
  const user = await prisma.user.update({ where: { id: req.user!.id }, data });
  res.json(toAccount(user));
};

/* ---------------- accounts (User table) ---------------- */

const ACCOUNT_READERS: Role[] = ['SUPER_ADMIN', 'MODERATOR', 'COMPLIANCE_OFFICER', 'FACILITY_ADMIN'];

// Roles that belong to one hospital. A hospital's moderator (or facility
// admin) creates and manages these accounts for their own hospital only.
const HOSPITAL_STAFF_ROLES: Role[] = ['DOCTOR', 'NURSE', 'RECEPTIONIST', 'BILLING_OFFICER', 'PHARMACIST', 'LAB_SCIENTIST', 'CHW'];
const MANAGEABLE_BY: Partial<Record<Role, Role[]>> = {
  MODERATOR: [...HOSPITAL_STAFF_ROLES, 'FACILITY_ADMIN'],
  FACILITY_ADMIN: HOSPITAL_STAFF_ROLES,
};
const HOSPITAL_BOUND: Role[] = [...HOSPITAL_STAFF_ROLES, 'FACILITY_ADMIN', 'MODERATOR'];

// Staff whose professional licence must be checked before they can work.
export const LICENSED: Partial<Record<Role, string>> = {
  DOCTOR: 'MDCN',
  NURSE: 'NMCN',
  PHARMACIST: 'PCN',
  LAB_SCIENTIST: 'MLSCN / RRBN',
  CHW: 'CHPRBN',
};

async function facilityExists(name: string) {
  const rows = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM "WebRecord" WHERE collection = 'facilities' AND data->>'name' = ${name}`;
  return (rows[0]?.n ?? 0) > 0;
}

async function listAccounts(v: Viewer, res: Response) {
  if (!ACCOUNT_READERS.includes(v.role)) throw new ApiError(403, 'Insufficient permissions');
  const hospitalOnly = !PLATFORM.includes(v.role);
  const users = await prisma.user.findMany({
    where: hospitalOnly
      ? { facility: v.facility ?? '__none__', OR: [{ role: { not: 'MODERATOR' } }, { id: v.id }] }
      : {},
    orderBy: { createdAt: 'desc' },
  });
  res.json(users.map(toAccount));
}

async function createAccount(v: Viewer, body: Record<string, unknown>, res: Response) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const role = body.role as Role;
  if (!email || !name || !ROLES.includes(role) || role === 'PATIENT') {
    throw new ApiError(400, 'Name, email and a valid staff role are required');
  }

  // Super Admin can create any staff role for any hospital (that's how each
  // hospital gets its moderator). Hospital admins only create their own
  // hospital's staff, and never another moderator.
  let facility: string | null = typeof body.facility === 'string' && body.facility.trim() ? body.facility.trim() : null;
  if (v.role === 'SUPER_ADMIN') {
    if (HOSPITAL_BOUND.includes(role)) {
      if (!facility) throw new ApiError(400, 'Choose the hospital this account belongs to');
      if (!(await facilityExists(facility))) throw new ApiError(400, `Unknown hospital "${facility}"`);
    }
  } else if (MANAGEABLE_BY[v.role]) {
    if (!MANAGEABLE_BY[v.role]!.includes(role)) throw new ApiError(403, `You can't create ${role} accounts`);
    if (!v.facility) throw new ApiError(403, 'Your account is not linked to a hospital');
    facility = v.facility;
  } else {
    throw new ApiError(403, 'Only an admin can create users');
  }

  if (await prisma.user.findUnique({ where: { email } })) {
    throw new ApiError(409, 'An account with this email already exists');
  }
  const { id } = await createAuthUser({ email, name, role });
  const user = await prisma.user.create({
    data: {
      id,
      email,
      name,
      role,
      phone: typeof body.phone === 'string' ? body.phone : null,
      facility,
      payer: typeof body.payer === 'string' ? body.payer : null,
      specialty: typeof body.specialty === 'string' && body.specialty.trim() ? body.specialty.trim() : null,
      license: typeof body.license === 'string' && body.license.trim() ? body.license.trim() : null,
      // Licensed staff can't work until their hospital's moderator verifies them.
      status: LICENSED[role] ? 'PENDING_VERIFICATION' : 'ACTIVE',
    },
  });
  if (LICENSED[role]) {
    await prisma.webRecord.create({
      data: {
        collection: 'verifications',
        id: `vf-${user.id.slice(0, 8)}`,
        data: {
          userId: user.id,
          name: user.name,
          role,
          regulator: LICENSED[role]!,
          license: user.license ?? '—',
          specialty: user.specialty ?? '—',
          submitted: new Date().toISOString(),
          docs: [],
          status: 'PENDING',
          _facilities: user.facility ? [user.facility] : [],
          _owner: user.id,
        },
      },
    });
  }
  res.status(201).json(toAccount(user));
}

async function updateAccount(v: Viewer, id: string, body: Record<string, unknown>, res: Response) {
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new ApiError(404, 'Account not found');
  if (id === v.id && (body.role !== undefined || body.status !== undefined)) {
    throw new ApiError(400, "You can't change your own role or status");
  }
  // Hospital admins may only manage their own hospital's staff.
  const manageable = MANAGEABLE_BY[v.role];
  const canManage =
    v.role === 'SUPER_ADMIN' ||
    (!!manageable && target.facility === v.facility && manageable.includes(target.role));
  if (!canManage) throw new ApiError(403, 'Insufficient permissions');

  const data: Prisma.UserUpdateInput = {};
  if (typeof body.license === 'string') data.license = body.license.trim() || null;
  if (body.status !== undefined) {
    if (!['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED'].includes(String(body.status))) {
      throw new ApiError(400, 'Invalid status');
    }
    data.status = body.status as User['status'];
  }
  if (body.role !== undefined) {
    const role = body.role as Role;
    if (!ROLES.includes(role)) throw new ApiError(400, 'Invalid role');
    if (v.role !== 'SUPER_ADMIN' && !manageable!.includes(role)) {
      throw new ApiError(403, `You can't assign the ${role} role`);
    }
    data.role = role;
  }
  const user = await prisma.user.update({ where: { id }, data });
  res.json(toAccount(user));
}

/* ---------------- doctors directory (real doctor accounts) ---------------- */

/* "Find a Doctor": every verified, active doctor account, with the profile
 * and open slots doctors manage in the mobile app. Not editable here. */
async function listDoctors(res: Response) {
  const doctors = await prisma.user.findMany({
    where: { role: 'DOCTOR', status: 'ACTIVE' },
    include: { doctorProfile: true, availability: true, doctorAppointments: { select: { patientId: true } } },
    orderBy: { name: 'asc' },
  });
  res.json(
    doctors.map((d) => ({
      id: d.id,
      name: d.name,
      specialty: d.doctorProfile?.specialty ?? d.specialty ?? 'General Practice',
      hospital: d.facility ?? d.doctorProfile?.hospital ?? '—',
      licence: d.doctorProfile?.licenseNumber ?? d.license ?? null,
      verified: d.doctorProfile ? d.doctorProfile.verificationStatus === 'VERIFIED' : true,
      visitType: 'Telemedicine & In-Person',
      fee: '—',
      experienceYears: null,
      patientsSeen: new Set(d.doctorAppointments.map((a) => a.patientId)).size,
      languages: '—',
      rating: '—',
      reviewCount: 0,
      about: '',
      slots: d.availability.map((a) => `${a.day}, ${a.timeRange}`),
    })),
  );
}

/* ---------------- generic collections ---------------- */

function policyFor(name: string) {
  const policy = COLLECTIONS[name];
  if (!policy) throw new ApiError(404, `Unknown collection: ${name}`);
  return policy;
}

type Row = Record<string, unknown>;
const asRow = (data: Prisma.JsonValue): Row =>
  data && typeof data === 'object' && !Array.isArray(data) ? (data as Row) : {};

export const listCollection = async (req: Request, res: Response) => {
  const name = param(req, 'name');
  const v = await viewer(req);
  if (name === 'accounts') {
    assertActive(v);
    return listAccounts(v, res);
  }
  if (name === 'doctors') return listDoctors(res);

  const policy = policyFor(name);
  if (!policy.read.includes(v.role)) throw new ApiError(403, 'Insufficient permissions');
  // Accounts awaiting licence verification can only see their own review.
  if (v.user.status !== 'ACTIVE' && name !== 'verifications') {
    throw new ApiError(403, 'Your account is awaiting verification');
  }

  const records = await prisma.webRecord.findMany({
    where: { collection: name },
    orderBy: { createdAt: 'desc' },
  });
  let rows: Row[] = records.map((r) => ({ ...asRow(r.data), id: r.id }));
  // Hospital staff counts come from real accounts, not a typed-in number.
  if (name === 'facilities') {
    const counts = await prisma.user.groupBy({ by: ['facility'], where: { facility: { not: null }, role: { not: 'PATIENT' } }, _count: true });
    const byName = new Map(counts.map((c) => [c.facility, c._count]));
    rows = rows.map((row) => ({ ...row, staff: byName.get(String(row.name)) ?? 0 }));
  }
  if (v.role === 'PATIENT' && policy.patientScoped) {
    rows = rows.filter((row) => ownsRow(row, v, name));
  }
  if (policy.ownerOnly?.includes(v.role)) {
    rows = rows.filter((row) => isOwnRecord(row, v));
  } else if (v.role !== 'PATIENT' && !policy.unscoped) {
    rows = rows.filter((row) => staffCanSee(row, v));
  }
  if (v.user.status !== 'ACTIVE') {
    rows = rows.filter((row) => row.userId === v.id);
  }
  res.json(rows);
};

export const addToCollection = async (req: Request, res: Response) => {
  const name = param(req, 'name');
  const v = await viewer(req);
  const body: Row = req.body && typeof req.body === 'object' ? req.body : {};
  assertActive(v);
  if (name === 'accounts') return createAccount(v, body, res);
  if (name === 'doctors') throw new ApiError(403, 'Doctor profiles come from doctor accounts');

  const policy = policyFor(name);
  if (!policy.write.includes(v.role)) throw new ApiError(403, 'Insufficient permissions');

  if (name === 'facilities' && !PLATFORM.includes(v.role)) {
    throw new ApiError(403, 'Only Super Admin can add hospitals');
  }
  if (name === 'notifications') throw new ApiError(403, 'Notifications are created by the system');
  if (name === 'verifications' && v.role !== 'SUPER_ADMIN') {
    const target = typeof body.userId === 'string' ? await prisma.user.findUnique({ where: { id: body.userId } }) : null;
    if (!target || target.facility !== v.facility) {
      throw new ApiError(403, 'You can only verify staff at your own hospital');
    }
  }
  const { id: clientId, ...rest } = body;
  const id = typeof clientId === 'string' && clientId ? clientId : randomUUID();
  // Tag the record with who it belongs to (facility, payer, doctor) so the
  // right staff — and only them — can see it. Clients can't set these.
  const clean = Object.fromEntries(Object.entries(rest).filter(([k]) => !k.startsWith('_')));
  const tags = policy.unscoped ? {} : tagsFor(clean, v.user, await loadFacilities(), await loadDoctorIds());
  const data: Row = { ...clean, ...tags, _owner: v.id };
  // Audit entries record who did it and from where — set by the server, not the client.
  if (name === 'auditLog') {
    const fwd = req.headers['x-forwarded-for'];
    Object.assign(data, {
      ip: (typeof fwd === 'string' ? fwd.split(',')[0]!.trim() : req.ip) ?? 'unknown',
      actor: v.name,
      role: v.role,
      facility: v.facility ?? 'Platform',
      at: new Date().toISOString(),
    });
  }
  if (v.role === 'PATIENT' && policy.patientScoped && namesSomeoneElse(rest, v, name)) {
    throw new ApiError(403, 'Patients can only create records about themselves');
  }

  const record = await prisma.webRecord.create({
    data: { collection: name, id, data: data as Prisma.InputJsonObject },
  });
  await notifyForChange(name, null, { ...asRow(record.data), id: record.id }, v.id);
  res.status(201).json({ ...asRow(record.data), id: record.id });
};

async function loadOwned(name: string, id: string, v: Viewer) {
  const policy = policyFor(name);
  if (!policy.write.includes(v.role)) throw new ApiError(403, 'Insufficient permissions');
  if (policy.appendOnly) throw new ApiError(403, 'This record cannot be changed');
  const record = await prisma.webRecord.findUnique({
    where: { collection_id: { collection: name, id } },
  });
  if (!record) throw new ApiError(404, 'Record not found');
  if (v.role === 'PATIENT' && policy.patientScoped && !ownsRow(asRow(record.data), v, name)) {
    throw new ApiError(404, 'Record not found');
  }
  if (policy.ownerOnly?.includes(v.role) && !isOwnRecord(asRow(record.data), v)) {
    throw new ApiError(404, 'Record not found');
  }
  if (name === 'facilities' && !PLATFORM.includes(v.role) && asRow(record.data).name !== v.facility) {
    throw new ApiError(403, 'You can only change your own hospital');
  }
  if (v.role !== 'PATIENT' && !policy.unscoped && !policy.ownerOnly?.includes(v.role) && !staffCanSee(asRow(record.data), v)) {
    throw new ApiError(404, 'Record not found');
  }
  return record;
}

export const updateInCollection = async (req: Request, res: Response) => {
  const name = param(req, 'name');
  const id = param(req, 'id');
  const v = await viewer(req);
  const body: Row = req.body && typeof req.body === 'object' ? req.body : {};

  // Applicants (even while on hold) may add documents to their own licence
  // review — the document list only, never its status.
  if (name === 'verifications' && !['SUPER_ADMIN', 'MODERATOR'].includes(v.role)) {
    const keys = Object.keys(body).filter((k) => k !== 'id');
    const own = await prisma.webRecord.findUnique({ where: { collection_id: { collection: name, id } } });
    if (!own || asRow(own.data).userId !== v.id) throw new ApiError(404, 'Record not found');
    if (keys.some((k) => k !== 'docs') || !Array.isArray(body.docs)) {
      throw new ApiError(403, 'You can only add documents to your application');
    }
    const updated = await prisma.webRecord.update({
      where: { collection_id: { collection: name, id } },
      data: { data: { ...asRow(own.data), docs: body.docs, docsUpdatedAt: new Date().toISOString() } as Prisma.InputJsonObject },
    });
    return res.json({ ...asRow(updated.data), id: updated.id });
  }

  assertActive(v);
  if (name === 'accounts') return updateAccount(v, id, body, res);
  if (name === 'doctors') throw new ApiError(403, 'Doctor profiles come from doctor accounts');

  const record = await loadOwned(name, id, v);
  const patch = Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'id' && !k.startsWith('_')));
  const data = { ...asRow(record.data), ...patch };
  if (v.role === 'PATIENT' && namesSomeoneElse(data, v, name)) {
    throw new ApiError(403, 'Patients can only change records about themselves');
  }
  const updated = await prisma.webRecord.update({
    where: { collection_id: { collection: name, id } },
    data: { data: data as Prisma.InputJsonObject },
  });
  await notifyForChange(name, { ...asRow(record.data), id }, { ...asRow(updated.data), id }, v.id);
  res.json({ ...asRow(updated.data), id: updated.id });
};

export const removeFromCollection = async (req: Request, res: Response) => {
  const name = param(req, 'name');
  const id = param(req, 'id');
  const v = await viewer(req);
  assertActive(v);
  if (name === 'accounts') throw new ApiError(403, 'Suspend accounts instead of deleting them');
  if (name === 'doctors') throw new ApiError(403, 'Doctor profiles come from doctor accounts');

  await loadOwned(name, id, v);
  await prisma.webRecord.delete({ where: { collection_id: { collection: name, id } } });
  res.status(204).end();
};
