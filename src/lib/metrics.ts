import type { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma.js';

/*
 * Lightweight, in-process monitoring for the admin "System Health" screen:
 * request counts, error rate and latency per minute for the last hour, plus
 * when this server started. Resets when the server restarts — for history
 * across restarts, plug in an external monitor.
 */

export const startedAt = new Date();

interface Bucket {
  minute: number;
  count: number;
  errors: number;
  durations: number[];
}
const WINDOW_MINUTES = 60;
const buckets: Bucket[] = [];

function bucketFor(minute: number): Bucket {
  let b = buckets[buckets.length - 1];
  if (!b || b.minute !== minute) {
    b = { minute, count: 0, errors: 0, durations: [] };
    buckets.push(b);
    while (buckets.length && buckets[0]!.minute <= minute - WINDOW_MINUTES) buckets.shift();
  }
  return b;
}

export const recordRequestMetrics = (req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/health') return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const b = bucketFor(Math.floor(Date.now() / 60_000));
    b.count++;
    if (res.statusCode >= 500) b.errors++;
    b.durations.push(ms);
  });
  next();
};

export function metricsSnapshot() {
  const now = Math.floor(Date.now() / 60_000);
  const recent = buckets.filter((b) => b.minute > now - WINDOW_MINUTES);
  const durations = recent.flatMap((b) => b.durations).sort((a, b) => a - b);
  const total = recent.reduce((s, b) => s + b.count, 0);
  const errors = recent.reduce((s, b) => s + b.errors, 0);
  const p95 = durations.length ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.95))]! : null;
  // Requests per minute for the last 10 minutes (oldest first, zeros included).
  const perMinute = Array.from({ length: 10 }, (_, i) => {
    const m = now - 9 + i;
    return recent.find((b) => b.minute === m)?.count ?? 0;
  });
  return {
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    requestsLastHour: total,
    errorRate: total ? errors / total : 0,
    p95LatencyMs: p95 === null ? null : Math.round(p95),
    requestsPerMinute: perMinute,
  };
}

/*
 * Remembers which days each user was active and on which channel (the
 * website sends `X-Client: web`; everything else is the mobile app). Writes
 * at most once per user/channel every 5 minutes.
 */
const lastWrite = new Map<string, number>();
export function recordActivity(userId: string, req: Request) {
  const channel = req.headers['x-client'] === 'web' ? 'WEB' : 'APP';
  const key = `${userId}:${channel}`;
  const now = Date.now();
  if (now - (lastWrite.get(key) ?? 0) < 5 * 60_000) return;
  lastWrite.set(key, now);
  const day = new Date(new Date().toISOString().slice(0, 10));
  prisma.userActivity
    .upsert({
      where: { userId_day_channel: { userId, day, channel } },
      update: { lastSeenAt: new Date() },
      create: { userId, day, channel },
    })
    .catch((err) => console.error('activity not recorded', err));
}
