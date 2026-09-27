import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

// pg.Pool defaults to idleTimeoutMillis: 10000 with no minimum connections,
// so it tears every connection down after just 10s of inactivity — completely
// normal between requests — forcing the next request to pay for a fresh
// TCP+TLS handshake all the way to the database region before it can even
// run its query. Keeping a couple of connections warm avoids that cold-start
// tax on typical request gaps.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  min: 2,
  max: 10,
  idleTimeoutMillis: 5 * 60 * 1000,
});

export const prisma = new PrismaClient({ adapter });
