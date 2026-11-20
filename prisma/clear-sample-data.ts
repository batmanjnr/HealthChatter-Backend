/*
 * One-off: removes all sample (mock) website data from the live database,
 * for every role.
 *
 * Deletes:
 *   - every website record (WebRecord): all sample appointments, wards, beds,
 *     triage, check-ins, prescriptions, stock, lab orders, invoices, payments,
 *     claims, complaints, reviews, licence reviews, audit log, etc.
 *   - the sample health profile on the test patient account
 * Then re-creates only the clean setup lists from prisma/setup-data.json:
 *   hospitals (no made-up staff counts, registration numbers or addresses),
 *   HMOs (no made-up member counts), specialties, drug list, consent types,
 *   compliance checklist (nothing ticked), integrations (not configured),
 *   data processors (Supabase only), security settings. No AI models.
 * Resets test accounts (…@healthchatter.test) to plain "Test <role>" names
 *   with no made-up phone, licence or Health ID numbers.
 * Clears the sample licence/specialty put on the real Dr. Emeka Obi account.
 *
 * Keeps: every login, your real users' data, sign-in activity.
 * Runs in one transaction — all or nothing.
 *
 *   npx tsx prisma/clear-sample-data.ts
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';

const SETUP = JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'setup-data.json'), 'utf8')) as {
  collection: string;
  id: string;
  data: Prisma.InputJsonObject;
}[];

const TEST_NAMES: Record<string, string> = {
  'patient@healthchatter.test': 'Test Patient',
  'pending.doctor@healthchatter.test': 'Test Doctor (unverified)',
  'nurse@healthchatter.test': 'Test Nurse',
  'chw@healthchatter.test': 'Test CHW',
  'reception@healthchatter.test': 'Test Receptionist',
  'pharmacist@healthchatter.test': 'Test Pharmacist',
  'lab@healthchatter.test': 'Test Lab Scientist',
  'billing@healthchatter.test': 'Test Billing Officer',
  'facility@healthchatter.test': 'Test Facility Admin',
  'claims@healthchatter.test': 'Test Claims Officer',
  'moderator@healthchatter.test': 'Test Moderator (LUTH)',
  'moderator.reddington@healthchatter.test': 'Test Moderator (Reddington)',
  'compliance@healthchatter.test': 'Test Compliance Officer',
  'admin@healthchatter.test': 'Test Super Admin',
};

async function main() {
  const results = await prisma.$transaction([
    prisma.webRecord.deleteMany({}),
    prisma.webRecord.createMany({ data: SETUP }),
    prisma.healthProfile.deleteMany({ where: { user: { email: 'patient@healthchatter.test' } } }),
    ...Object.entries(TEST_NAMES).map(([email, name]) =>
      prisma.user.updateMany({
        where: { email },
        data: { name, phone: null, license: null, specialty: null, healthId: null },
      }),
    ),
    prisma.user.updateMany({
      where: { email: 'peaceolaoluwa2006@gmail.com', license: 'MDCN/R/45821' },
      data: { license: null, specialty: null },
    }),
  ]);
  const [deleted, created, profile] = results as unknown as { count: number }[];
  console.log(`Deleted ${deleted?.count} website records; re-created ${created?.count} clean setup rows.`);
  console.log(`Removed ${profile?.count} sample health profile; reset ${Object.keys(TEST_NAMES).length} test accounts.`);

  const left = await prisma.webRecord.groupBy({ by: ['collection'], _count: true, orderBy: { collection: 'asc' } });
  console.log('Left (setup lists only):', left.map((r) => `${r.collection}:${r._count}`).join(' '));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
