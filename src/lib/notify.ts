import { randomUUID } from 'node:crypto';
import { prisma } from './prisma.js';

/*
 * In-app notifications (the bell on the website). Each one belongs to a
 * single account (`userId`) and only that account can see it. They're
 * created here by the server when something happens — never by clients.
 */

type Row = Record<string, unknown>;

export async function notify(userId: string | null | undefined, title: string, body: string) {
  if (!userId) return;
  await prisma.webRecord
    .create({
      data: {
        collection: 'notifications',
        id: randomUUID(),
        data: { userId, title, body, at: new Date().toISOString(), read: false },
      },
    })
    .catch((err) => console.error('notification not saved', err));
}

/* The patient's account behind a record, if they have one: the patient who
 * created it, a patientId that is an account id, or a chart linked to one. */
async function patientAccount(row: Row): Promise<string | null> {
  const pid = typeof row.patientId === 'string' ? row.patientId : null;
  if (pid) {
    if (await prisma.user.findFirst({ where: { id: pid, role: 'PATIENT' }, select: { id: true } })) return pid;
    const chart = await prisma.webRecord.findUnique({ where: { collection_id: { collection: 'patients', id: pid } } });
    const linked = (chart?.data as Row | undefined)?.userId;
    if (typeof linked === 'string') return linked;
  }
  const owner = typeof row._owner === 'string' ? row._owner : null;
  if (owner && (await prisma.user.findFirst({ where: { id: owner, role: 'PATIENT' }, select: { id: true } }))) return owner;
  return null;
}

const changed = (before: Row | null, after: Row, key: string) => !before || before[key] !== after[key];

/* Called after a website record is created (before = null) or updated. */
export async function notifyForChange(collection: string, before: Row | null, after: Row, actorId: string) {
  const status = String(after.status ?? '');
  switch (collection) {
    case 'appointments': {
      if (!before && typeof after._doctorId === 'string' && after._doctorId !== actorId) {
        await notify(after._doctorId, 'New appointment', `${after.patient ?? 'A patient'} — ${new Date(String(after.at)).toLocaleString('en-NG')}`);
      }
      if (before && changed(before, after, 'status')) {
        const patient = await patientAccount(after);
        if (patient !== actorId) await notify(patient, `Appointment ${status.toLowerCase()}`, `With ${after.doctor ?? 'your doctor'} on ${new Date(String(after.at)).toLocaleString('en-NG')}`);
        if (typeof after._doctorId === 'string' && after._doctorId !== actorId) {
          await notify(after._doctorId, `Appointment ${status.toLowerCase()}`, `${after.patient ?? 'Patient'} — ${new Date(String(after.at)).toLocaleString('en-NG')}`);
        }
      }
      break;
    }
    case 'prescriptions':
      if (!before || (changed(before, after, 'status') && status === 'READY')) {
        await notify(await patientAccount(after), before ? 'Prescription ready' : 'New prescription', `${after.drug ?? 'Medication'} ${after.dosage ?? ''}`.trim());
      }
      break;
    case 'labOrders':
      if (after.released === true && (!before || before.released !== true)) {
        await notify(await patientAccount(after), 'Lab result ready', `${after.test ?? 'Your test'} result has been released.`);
      }
      break;
    case 'verifications':
      if (before && changed(before, after, 'status') && typeof after.userId === 'string') {
        const text: Record<string, string> = {
          APPROVED: 'Your licence has been verified. Your account is active.',
          REJECTED: `Your licence could not be verified.${after.note ? ` ${after.note}` : ''}`,
          INFO_REQUESTED: `More information is needed for your licence check.${after.note ? ` ${after.note}` : ''}`,
        };
        if (text[status]) await notify(after.userId, 'Licence verification', text[status]!);
      }
      break;
    case 'claims':
      if (before && changed(before, after, 'status') && typeof after._owner === 'string' && after._owner !== actorId) {
        await notify(after._owner, `Claim ${after.id ?? ''} ${status.toLowerCase()}`.replace('  ', ' '), String(after.query ?? after.diagnosis ?? ''));
      }
      break;
    case 'refillRequests':
      if (before && changed(before, after, 'status')) {
        await notify(await patientAccount(after), 'Refill request update', `${after.drug ?? 'Medication'}: ${status.toLowerCase().replace('_', ' ')}`);
      }
      break;
  }
}
