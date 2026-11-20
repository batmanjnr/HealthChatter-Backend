import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { metricsSnapshot } from '../lib/metrics.js';
import { ApiError } from '../utils/ApiError.js';

/* Figures for the admin dashboards, computed from the live database. */

const PROVIDER_ROLES = ['DOCTOR', 'NURSE', 'PHARMACIST', 'LAB_SCIENTIST', 'CHW'] as const;

const daysAgo = (n: number) => {
  const d = new Date(new Date().toISOString().slice(0, 10));
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

function requireRoles(req: Request, roles: string[]) {
  if (!roles.includes(req.user!.role)) throw new ApiError(403, 'Insufficient permissions');
}

export const platformStats = async (req: Request, res: Response) => {
  requireRoles(req, ['SUPER_ADMIN', 'COMPLIANCE_OFFICER']);

  const [patients, newPatientsThisWeek, verifiedProviders, activity] = await Promise.all([
    prisma.user.count({ where: { role: 'PATIENT' } }),
    prisma.user.count({ where: { role: 'PATIENT', createdAt: { gte: daysAgo(7) } } }),
    prisma.user.count({ where: { role: { in: [...PROVIDER_ROLES] }, status: 'ACTIVE' } }),
    prisma.userActivity.findMany({ where: { day: { gte: daysAgo(29) } }, select: { userId: true, day: true, channel: true } }),
  ]);

  // Distinct users per day, last 7 days (oldest first).
  const dailyActive = Array.from({ length: 7 }, (_, i) => {
    const day = daysAgo(6 - i);
    const key = day.toISOString().slice(0, 10);
    const users = new Set(activity.filter((a) => a.day.toISOString().slice(0, 10) === key).map((a) => a.userId));
    return { day: key, users: users.size };
  });

  // Distinct users per channel, last 30 days.
  const channels: Record<string, number> = {};
  for (const ch of ['WEB', 'APP']) {
    channels[ch] = new Set(activity.filter((a) => a.channel === ch).map((a) => a.userId)).size;
  }

  res.json({ patients, newPatientsThisWeek, verifiedProviders, dailyActive, channels, server: metricsSnapshot() });
};

export const systemStats = async (req: Request, res: Response) => {
  requireRoles(req, ['SUPER_ADMIN']);
  const t = process.hrtime.bigint();
  let dbLatencyMs: number | null = null;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Math.round(Number(process.hrtime.bigint() - t) / 1e6);
  } catch {
    dbLatencyMs = null;
  }
  res.json({ ...metricsSnapshot(), dbLatencyMs, nodeVersion: process.version });
};

/* The caller's own recent sign-ins, per channel (Settings → Active sessions). */
export const mySessions = async (req: Request, res: Response) => {
  const rows = await prisma.userActivity.findMany({
    where: { userId: req.user!.id },
    orderBy: { lastSeenAt: 'desc' },
  });
  const latest: Record<string, string> = {};
  for (const r of rows) if (!latest[r.channel]) latest[r.channel] = r.lastSeenAt.toISOString();
  res.json(latest);
};
