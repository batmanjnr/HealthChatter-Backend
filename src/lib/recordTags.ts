import { prisma } from './prisma.js';

/*
 * Every website record carries hidden tags that say who it belongs to, so
 * the server can show each staff member only their own organisation's data:
 *
 *   _facilities  facility names involved (care facility, pharmacy, lab,
 *                referral destination) — staff of any of them can see it
 *   _payer       the HMO / insurer — that payer's claims officers can see it
 *   _doctorId    the doctor's account id — that doctor can always see it
 *   _owner       the account that created it
 *
 * Tags are matched by account id or by the facility/payer an admin assigned
 * to the account, never by anyone's display name.
 */

type Row = Record<string, unknown>;

const norm = (s: string) => s.toLowerCase().split(',')[0]!.trim();

interface FacilityRef {
  name: string;
  keys: string[];
}

/* Facility names + aliases (e.g. "LUTH") from the facilities collection. */
export async function loadFacilities(): Promise<FacilityRef[]> {
  const rows = await prisma.webRecord.findMany({ where: { collection: 'facilities' } });
  return rows.map((r) => {
    const d = r.data as Row;
    const name = String(d.name);
    const aliases = Array.isArray(d.aliases) ? d.aliases.map(String) : [];
    return { name, keys: [name, ...aliases].map(norm) };
  });
}

/* Maps free text like "LUTH, Idi-Araba" or "LUTH Renal Unit" to a facility name. */
export function resolveFacility(text: unknown, facilities: FacilityRef[]): string | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  const t = norm(text);
  const hit = facilities.find((f) => f.keys.some((k) => t === k || t.startsWith(`${k} `)));
  return hit?.name ?? null;
}

/* Doctor display name → account id, for records that only name the doctor. */
export async function loadDoctorIds(): Promise<Map<string, string>> {
  const docs = await prisma.user.findMany({ where: { role: 'DOCTOR' }, select: { id: true, name: true } });
  return new Map(docs.map((d) => [d.name, d.id]));
}

const FACILITY_FIELDS = ['facility', 'pharmacy', 'toFacility', 'provider', 'hospital', 'against', 'lab'];

export function tagsFor(
  row: Row,
  creator: { id: string; role: string; facility?: string | null; payer?: string | null } | null,
  facilities: FacilityRef[],
  doctorIds: Map<string, string>,
): Row {
  const set = new Set<string>(Array.isArray(row._facilities) ? row._facilities.map(String) : []);
  if (creator?.facility && creator.role !== 'PATIENT') set.add(creator.facility);
  for (const f of FACILITY_FIELDS) {
    const name = resolveFacility(row[f], facilities);
    if (name) set.add(name);
  }

  const tags: Row = { _facilities: [...set] };
  const payer = typeof row.payer === 'string' && row.payer !== 'Self-pay' ? row.payer : creator?.payer;
  if (row._payer ?? payer) tags._payer = row._payer ?? payer;

  const doctorName = [row.doctor, row.orderedBy, row.author, row.from].find(
    (n) => typeof n === 'string' && doctorIds.has(n),
  ) as string | undefined;
  const knownId = typeof row.doctorId === 'string' && [...doctorIds.values()].includes(row.doctorId) ? row.doctorId : undefined;
  const doctorId = row._doctorId ?? knownId ?? (creator?.role === 'DOCTOR' ? creator.id : doctorName && doctorIds.get(doctorName));
  if (doctorId) tags._doctorId = doctorId;
  return tags;
}
