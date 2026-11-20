import type { Role } from '../../generated/prisma/client.js';

/*
 * Access rules for the website's data collections (stored in WebRecord).
 *
 *  read / write   which roles may list / add-update-delete rows
 *  patientScoped  a PATIENT only ever sees (and may only change) rows that are
 *                 about them — matched by the fields in `ownsRow` below
 *  appendOnly     rows can be added but never edited or removed (audit trail)
 *
 * A collection that isn't listed here doesn't exist as far as the API is
 * concerned (404), so nothing is readable by accident.
 */

const ALL: Role[] = [
  'PATIENT', 'DOCTOR', 'NURSE', 'CHW', 'RECEPTIONIST', 'PHARMACIST', 'LAB_SCIENTIST',
  'BILLING_OFFICER', 'FACILITY_ADMIN', 'CLAIMS_OFFICER', 'MODERATOR', 'COMPLIANCE_OFFICER',
  'SUPER_ADMIN',
];
const STAFF = ALL.filter((r) => r !== 'PATIENT');
// Platform-wide roles: see every hospital's data.
export const PLATFORM: Role[] = ['SUPER_ADMIN', 'COMPLIANCE_OFFICER'];
// Each hospital's own administrators (one hospital each).
export const HOSPITAL_ADMINS: Role[] = ['FACILITY_ADMIN', 'MODERATOR'];
const ADMINS: Role[] = [...PLATFORM, ...HOSPITAL_ADMINS];

export interface CollectionPolicy {
  read: Role[];
  write: Role[];
  patientScoped?: boolean;
  appendOnly?: boolean;
  /** These roles only see/change rows that belong to them (`_owner`, `userId` or `doctor` = their name). */
  ownerOnly?: Role[];
  /** Every staff role sees all rows (reference data). Otherwise non-platform
   *  staff only see rows tagged with their facility, payer or account. */
  unscoped?: boolean;
}

const pub = (write: Role[]): CollectionPolicy => ({ read: ALL, write, unscoped: true });
const scoped = (write: Role[] = ALL, extra: Partial<CollectionPolicy> = {}): CollectionPolicy => ({
  read: ALL,
  write,
  patientScoped: true,
  ...extra,
});
const staff = (write: Role[] = STAFF, read: Role[] = STAFF): CollectionPolicy => ({ read, write });

export const COLLECTIONS: Record<string, CollectionPolicy> = {
  // Reference data everyone can read
  doctors: pub(PLATFORM),
  specialties: pub(PLATFORM),
  hmos: pub(PLATFORM),
  facilities: pub(ADMINS),
  consentTypes: pub(PLATFORM),
  drugFormulary: pub([...ADMINS, 'PHARMACIST']),
  priceList: staff([...ADMINS, 'BILLING_OFFICER']),
  // Each person's own notifications (created by the server, see lib/notify.ts)
  // and their own saved preferences.
  notifications: { read: ALL, write: ALL, ownerOnly: ALL, unscoped: true },
  userPrefs: { read: ALL, write: ALL, ownerOnly: ALL, unscoped: true },

  // Patient-facing records: patients see only their own rows
  appointments: scoped(),
  prescriptions: scoped(),
  refillRequests: scoped(),
  referrals: scoped(),
  labOrders: scoped(),
  imagingStudies: scoped(),
  invoices: scoped(),
  payments: scoped(),
  refunds: scoped(),
  consents: scoped([...PLATFORM, 'PATIENT'], { read: [...PLATFORM, 'PATIENT'] }),
  dataRequests: scoped([...PLATFORM, 'PATIENT'], { read: [...PLATFORM, 'PATIENT'] }),
  dependants: scoped(),
  threads: scoped(),
  complaints: scoped(),
  reviews: scoped([...PLATFORM, 'MODERATOR', 'PATIENT'], { read: [...PLATFORM, 'MODERATOR', 'PATIENT'] }),
  aiFlags: scoped([...PLATFORM, 'PATIENT'], { read: [...PLATFORM, 'PATIENT'] }),
  checkins: scoped(),
  deliveries: scoped(),
  claims: scoped([...STAFF]),
  enrollees: scoped([...STAFF]),
  auditLog: scoped(ALL, { appendOnly: true }),

  // A patient's own health record on the website (one row per item)
  labResults: scoped(STAFF),
  conditions: scoped(STAFF),
  immunizations: scoped(STAFF),
  medications: scoped(STAFF),
  billItems: scoped(),
  insurancePolicies: scoped(),
  visits: scoped(STAFF),
  patientReferrals: scoped(STAFF),
  patientImaging: scoped(STAFF),
  vitals: scoped(STAFF),

  // Clinical & operational — staff only
  patients: staff(),
  inBasket: staff(),
  telemedicineQueue: staff(),
  labAmendments: staff(),
  inventory: staff(),
  triageQueue: staff(),
  wards: staff(),
  beds: staff(),
  nursingTasks: staff(),
  syncQueue: staff(),
  homeVisits: staff(),
  screenings: staff(),
  admissions: staff(),
  preauths: staff(),
  earnings: staff(),
  staff: staff(ADMINS),
  departments: staff(ADMINS),
  notifiable: staff(),
  clinicalNotes: staff(),
  breakGlass: staff(STAFF),

  // Platform governance
  // A hospital's moderator reviews applicants at their hospital; Super Admin
  // handles everyone else. Other staff only see their own application.
  verifications: { read: STAFF, write: ['SUPER_ADMIN', 'MODERATOR'], ownerOnly: STAFF.filter((r) => !PLATFORM.includes(r) && r !== 'MODERATOR') },
  complianceChecklist: { ...staff(['COMPLIANCE_OFFICER', 'SUPER_ADMIN'], PLATFORM), unscoped: true },
  platformSettings: { ...staff(['SUPER_ADMIN'], ['SUPER_ADMIN']), unscoped: true },
  payoutAccounts: { read: ['DOCTOR', 'SUPER_ADMIN', 'BILLING_OFFICER'], write: ['DOCTOR', 'SUPER_ADMIN'], ownerOnly: ['DOCTOR'] },
  suspended: staff(['SUPER_ADMIN', 'MODERATOR']),
  incidents: staff(PLATFORM),
  processors: staff(PLATFORM),
  integrations: staff(['SUPER_ADMIN']),
  aiModels: staff(['SUPER_ADMIN']),
};

export interface Viewer {
  id: string;
  name: string;
  role: Role;
  facility?: string | null;
  payer?: string | null;
  /** The patient's record id in the `patients` collection, if linked (e.g. "pt-1"). */
  patientRecordId?: string | null;
}

type Row = Record<string, unknown>;

const SUBJECT_FIELDS = ['patient', 'patientId', 'subject', 'enrollee', 'from', 'user', 'guardian'];

/* True when a new row names a patient who isn't the viewer. A patient may only
 * create rows that name themselves or nobody (those are then theirs via _owner). */
export function namesSomeoneElse(row: Row, viewer: Viewer, collection: string): boolean {
  const named = SUBJECT_FIELDS.some((f) => row[f] !== undefined && row[f] !== null && row[f] !== '');
  return named && !ownsRow({ ...row, _owner: undefined }, viewer, collection);
}

/* Can a (non-patient) staff member see this row? Platform roles see everything;
 * everyone else sees rows tagged with their account, facility or payer. */
export function staffCanSee(row: Row, viewer: Viewer): boolean {
  if (PLATFORM.includes(viewer.role)) return true;
  if (row._owner === viewer.id || row._doctorId === viewer.id || row.userId === viewer.id) return true;
  const facilities = Array.isArray(row._facilities) ? row._facilities : [];
  if (viewer.facility && facilities.includes(viewer.facility)) return true;
  if (viewer.payer && row._payer === viewer.payer) return true;
  return false;
}

export function isOwnRecord(row: Row, viewer: Viewer): boolean {
  return row._owner === viewer.id || row.userId === viewer.id || row.doctor === viewer.name;
}

/* True when a row is about this patient. Rows created by a patient through
 * the API are stamped with `_owner`, older/seeded rows are matched by name. */
export function ownsRow(row: Row, viewer: Viewer, collection: string): boolean {
  if (row._owner === viewer.id || row.patientId === viewer.id) return true;
  if (viewer.patientRecordId && row.patientId === viewer.patientRecordId) return true;
  const name = viewer.name;
  const nameFields = ['patient', 'subject', 'enrollee', 'from', 'user', 'guardian'];
  if (nameFields.some((f) => row[f] === name)) return true;
  if (collection === 'enrollees' && row.name === name) return true;
  if (collection === 'auditLog' && typeof row.resource === 'string') {
    return row.resource.includes(name);
  }
  return false;
}
