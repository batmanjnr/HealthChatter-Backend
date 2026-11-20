/*
 * Sets up the live database for testing the website — no sample records.
 *   1. a login for every role (test accounts, all start with no data)
 *   2. the setup lists the screens need: hospitals, HMOs, specialties, drug
 *      list, consent types, compliance checklist, integrations, AI models,
 *      data processors and security settings (prisma/setup-data.json)
 *
 * Safe to re-run: existing accounts and rows are never changed.
 *
 *   npm run seed:web
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Prisma, Role } from '../generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';
import { createAuthUser, findAuthUserId } from '../src/lib/authAdmin.js';

const TEST_PASSWORD = process.env.SEED_TEST_PASSWORD ?? 'Healthchatter@2026';
const SETUP_DATA = path.resolve(import.meta.dirname, 'setup-data.json');

interface SeedAccount {
  role: Role;
  name: string;
  email: string;
  phone?: string;
  status?: 'ACTIVE' | 'PENDING_VERIFICATION';
  facility?: string;
  specialty?: string;
  license?: string;
  payer?: string;
  healthId?: string;
}

// Test logins, one per role. No made-up phone or licence numbers — fill those
// in from Settings if you want them. Facility / payer links decide what each
// account can see, so they're set.
const LUTH = 'Lagos University Teaching Hospital';
const ACCOUNTS: SeedAccount[] = [
  { role: 'PATIENT', name: 'Test Patient', email: 'patient@healthchatter.test' },
  { role: 'DOCTOR', name: 'Test Doctor (unverified)', email: 'pending.doctor@healthchatter.test', status: 'PENDING_VERIFICATION', facility: LUTH },
  { role: 'NURSE', name: 'Test Nurse', email: 'nurse@healthchatter.test', facility: LUTH },
  { role: 'CHW', name: 'Test CHW', email: 'chw@healthchatter.test', facility: 'PHC Ikeja' },
  { role: 'RECEPTIONIST', name: 'Test Receptionist', email: 'reception@healthchatter.test', facility: LUTH },
  { role: 'PHARMACIST', name: 'Test Pharmacist', email: 'pharmacist@healthchatter.test', facility: 'HealthPlus Pharmacy, Yaba' },
  { role: 'LAB_SCIENTIST', name: 'Test Lab Scientist', email: 'lab@healthchatter.test', facility: 'Synlab Diagnostics, Ikeja' },
  { role: 'BILLING_OFFICER', name: 'Test Billing Officer', email: 'billing@healthchatter.test', facility: LUTH },
  { role: 'FACILITY_ADMIN', name: 'Test Facility Admin', email: 'facility@healthchatter.test', facility: LUTH },
  { role: 'CLAIMS_OFFICER', name: 'Test Claims Officer', email: 'claims@healthchatter.test', payer: 'AXA Mansard Health' },
  { role: 'MODERATOR', name: 'Test Moderator (LUTH)', email: 'moderator@healthchatter.test', facility: LUTH },
  { role: 'MODERATOR', name: 'Test Moderator (Reddington)', email: 'moderator.reddington@healthchatter.test', facility: 'Reddington Hospital, VI' },
  { role: 'COMPLIANCE_OFFICER', name: 'Test Compliance Officer', email: 'compliance@healthchatter.test' },
  { role: 'SUPER_ADMIN', name: 'Test Super Admin', email: 'admin@healthchatter.test' },
];

async function seedAccounts() {
  const created: string[] = [];
  for (const a of ACCOUNTS) {
    if (await prisma.user.findUnique({ where: { email: a.email } })) continue;

    let id = await findAuthUserId(a.email);
    if (!id) id = (await createAuthUser({ email: a.email, password: TEST_PASSWORD, name: a.name, role: a.role })).id;

    await prisma.user.create({
      data: {
        id,
        email: a.email,
        name: a.name,
        role: a.role,
        phone: a.phone ?? null,
        status: a.status ?? 'ACTIVE',
        facility: a.facility ?? null,
        specialty: a.specialty ?? null,
        license: a.license ?? null,
        payer: a.payer ?? null,
        healthId: a.healthId ?? null,
      },
    });
    created.push(`${a.role.padEnd(18)} ${a.email}`);
  }
  return created;
}

async function seedSetupLists() {
  const rows = JSON.parse(readFileSync(SETUP_DATA, 'utf8')) as { collection: string; id: string; data: Prisma.InputJsonObject }[];
  const { count } = await prisma.webRecord.createMany({ data: rows, skipDuplicates: true });
  return `${count} new of ${rows.length} setup rows`;
}

async function main() {
  const created = await seedAccounts();
  console.log(created.length ? `Created ${created.length} accounts (password: ${TEST_PASSWORD}):` : 'All test accounts already exist.');
  created.forEach((c) => console.log('  ' + c));
  console.log(`Setup lists: ${await seedSetupLists()}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
