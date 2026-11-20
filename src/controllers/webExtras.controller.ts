import type { Request, Response } from 'express';
import type { Role } from '../../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { PLATFORM } from '../lib/webCollections.js';
import { ApiError } from '../utils/ApiError.js';

/*
 * Website features that aren't plain collections: file uploads, and
 * conversations on the real Message table (the same messages the mobile
 * app shows).
 */

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = /^(application\/pdf|image\/(png|jpe?g|webp|heic))$/;

/* ---------------- files ---------------- */

export const uploadFile = async (req: Request, res: Response) => {
  const { name, mime, dataBase64 } = req.body ?? {};
  if (typeof name !== 'string' || typeof mime !== 'string' || typeof dataBase64 !== 'string') {
    throw new ApiError(400, 'name, mime and dataBase64 are required');
  }
  if (!ALLOWED_MIME.test(mime)) throw new ApiError(400, 'Only PDF or image files can be uploaded');
  const data = Buffer.from(dataBase64, 'base64');
  if (!data.length) throw new ApiError(400, 'The file is empty');
  if (data.length > MAX_FILE_BYTES) throw new ApiError(413, 'Files must be 5 MB or smaller');

  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  const file = await prisma.webFile.create({
    data: { ownerId: me.id, facility: me.facility, name: name.slice(0, 200), mime, size: data.length, data },
  });
  res.status(201).json({ id: file.id, name: file.name, mime: file.mime, size: file.size });
};

export const downloadFile = async (req: Request, res: Response) => {
  const file = await prisma.webFile.findUnique({ where: { id: String(req.params.id) } });
  if (!file) throw new ApiError(404, 'File not found');
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  // Uploader, platform roles, or staff of the uploader's hospital.
  const allowed =
    file.ownerId === me.id ||
    PLATFORM.includes(me.role) ||
    (me.role !== 'PATIENT' && !!file.facility && file.facility === me.facility);
  if (!allowed) throw new ApiError(404, 'File not found');
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
  res.send(Buffer.from(file.data));
};

/* ---------------- messaging ---------------- */

const label = (u: { id: string; name: string; role: Role; facility: string | null }) => ({
  id: u.id,
  name: u.name,
  role: u.role,
  facility: u.facility,
});

/* Everyone the caller has exchanged messages with, newest first. */
export const listConversations = async (req: Request, res: Response) => {
  const me = req.user!.id;
  const messages = await prisma.message.findMany({
    where: { OR: [{ senderId: me }, { receiverId: me }] },
    orderBy: { sentAt: 'desc' },
    take: 2000,
  });
  const byUser = new Map<string, { last: string; at: Date; unread: number }>();
  for (const m of messages) {
    const other = m.senderId === me ? m.receiverId : m.senderId;
    const entry = byUser.get(other) ?? { last: m.content, at: m.sentAt, unread: 0 };
    if (m.receiverId === me && !m.readAt) entry.unread++;
    byUser.set(other, entry);
  }
  const users = await prisma.user.findMany({ where: { id: { in: [...byUser.keys()] } } });
  res.json(
    users
      .map((u) => ({ ...label(u), ...byUser.get(u.id)! }))
      .sort((a, b) => b.at.getTime() - a.at.getTime()),
  );
};

/* People the caller may start a conversation with. */
export const listContacts = async (req: Request, res: Response) => {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  let users;
  if (me.role === 'PATIENT') {
    // Patients can message any active doctor.
    users = await prisma.user.findMany({ where: { role: 'DOCTOR', status: 'ACTIVE' } });
  } else if (PLATFORM.includes(me.role)) {
    users = await prisma.user.findMany({ where: { status: 'ACTIVE', NOT: { id: me.id } } });
  } else {
    // Staff: colleagues at the same hospital, plus their own patients.
    const patientIds = new Set<string>();
    if (me.role === 'DOCTOR') {
      const appts = await prisma.appointment.findMany({ where: { doctorId: me.id }, select: { patientId: true } });
      appts.forEach((a) => patientIds.add(a.patientId));
      const webAppts = await prisma.$queryRaw<{ pid: string }[]>`
        SELECT DISTINCT data->>'patientId' AS pid FROM "WebRecord"
        WHERE collection = 'appointments' AND data->>'_doctorId' = ${me.id}`;
      webAppts.forEach((a) => a.pid && patientIds.add(a.pid));
    }
    users = await prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        NOT: { id: me.id },
        OR: [{ facility: me.facility ?? '__none__', role: { not: 'PATIENT' } }, { id: { in: [...patientIds] } }],
      },
    });
  }
  res.json(users.filter((u) => u.id !== me.id).map(label).sort((a, b) => a.name.localeCompare(b.name)));
};
