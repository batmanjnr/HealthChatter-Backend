import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import type { CreateDoctorProfileInput, UpdateDoctorInput } from '../schemas/doctor.schema.js';
import type { CreateAvailabilitySlotInput } from '../schemas/availability.schema.js';
import type { CreateEncounterInput } from '../schemas/encounter.schema.js';

const RESULT_LIMIT = 30;

// Public-ish directory (any authenticated patient or doctor) of doctors who
// have completed verification — this is what patients search to book an
// appointment with. Unverified doctors are deliberately excluded.
export const listDoctors = async (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const doctors = await prisma.user.findMany({
    where: {
      role: 'DOCTOR',
      doctorProfile: { verificationStatus: 'VERIFIED' },
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              {
                doctorProfile: {
                  is: { specialty: { contains: search, mode: 'insensitive' as const } },
                },
              },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      doctorProfile: { select: { specialty: true } },
    },
    orderBy: { name: 'asc' },
    take: RESULT_LIMIT,
  });

  res.json(doctors);
};

export const getDoctorById = async (req: Request, res: Response) => {
  const doctor = await prisma.user.findFirst({
    where: {
      id: req.params.id as string,
      role: 'DOCTOR',
      doctorProfile: { verificationStatus: 'VERIFIED' },
    },
    select: {
      id: true,
      name: true,
      doctorProfile: { select: { specialty: true } },
    },
  });

  if (!doctor) {
    throw new ApiError(404, 'Doctor not found');
  }

  res.json(doctor);
};

export const getMe = async (req: Request, res: Response) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: { doctorProfile: true },
  });
  res.json(user);
};

export const createProfile = async (req: Request, res: Response) => {
  const { specialty, hospital, licenseNumber } = req.body as CreateDoctorProfileInput;

  const existing = await prisma.doctorProfile.findUnique({ where: { userId: req.user!.id } });
  if (existing) {
    throw new ApiError(409, 'Doctor profile already exists');
  }

  const profile = await prisma.doctorProfile.create({
    data: { userId: req.user!.id, specialty, hospital: hospital ?? null, licenseNumber },
  });

  res.status(201).json(profile);
};

export const updateMe = async (req: Request, res: Response) => {
  const { name, phone, specialty, hospital } = req.body as UpdateDoctorInput;

  if (specialty !== undefined || hospital !== undefined) {
    const profile = await prisma.doctorProfile.findUnique({ where: { userId: req.user!.id } });
    if (!profile) {
      throw new ApiError(400, 'Complete your doctor profile first via POST /doctors/me/profile');
    }
  }

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(specialty !== undefined || hospital !== undefined
        ? {
            doctorProfile: {
              update: {
                ...(specialty !== undefined ? { specialty } : {}),
                ...(hospital !== undefined ? { hospital } : {}),
              },
            },
          }
        : {}),
    },
    include: { doctorProfile: true },
  });

  res.json(user);
};

export const getMyAppointments = async (req: Request, res: Response) => {
  const appointments = await prisma.appointment.findMany({
    where: { doctorId: req.user!.id },
    orderBy: { scheduledAt: 'desc' },
    include: { patient: { select: { id: true, name: true } } },
  });
  res.json(appointments);
};

export const getVerificationStatus = async (req: Request, res: Response) => {
  const profile = await prisma.doctorProfile.findUniqueOrThrow({
    where: { userId: req.user!.id },
    select: { verificationStatus: true },
  });
  res.json(profile);
};

export const getMyMessages = async (req: Request, res: Response) => {
  const messages = await prisma.message.findMany({
    where: { OR: [{ senderId: req.user!.id }, { receiverId: req.user!.id }] },
    orderBy: { sentAt: 'desc' },
    include: {
      sender: { select: { id: true, name: true } },
      receiver: { select: { id: true, name: true } },
    },
  });
  res.json(messages);
};

// A doctor can look up a patient's basic identity only if they already have
// an existing relationship (an appointment, message, or prescription) with
// them — this is not a general patient directory.
export const getMyPatientById = async (req: Request, res: Response) => {
  const doctorId = req.user!.id;
  const patientId = req.params.patientId as string;

  const [appointment, message, prescription, labTest] = await Promise.all([
    prisma.appointment.findFirst({ where: { doctorId, patientId } }),
    prisma.message.findFirst({
      where: {
        OR: [
          { senderId: doctorId, receiverId: patientId },
          { senderId: patientId, receiverId: doctorId },
        ],
      },
    }),
    prisma.prescription.findFirst({ where: { doctorId, patientId } }),
    prisma.labTest.findFirst({ where: { doctorId, patientId } }),
  ]);

  if (!appointment && !message && !prescription && !labTest) {
    throw new ApiError(404, 'No relationship with this patient');
  }

  const patient = await prisma.user.findFirst({
    where: { id: patientId, role: 'PATIENT' },
    select: { id: true, name: true, phone: true },
  });
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  res.json(patient);
};

// The roster of patients this doctor has an existing relationship with —
// derived from appointments, messages, prescriptions, and lab tests, not a
// general directory.
export const getMyPatients = async (req: Request, res: Response) => {
  const doctorId = req.user!.id;

  const [appointments, messages, prescriptions, labTests] = await Promise.all([
    prisma.appointment.findMany({ where: { doctorId }, select: { patientId: true } }),
    prisma.message.findMany({
      where: { OR: [{ senderId: doctorId }, { receiverId: doctorId }] },
      select: { senderId: true, receiverId: true },
    }),
    prisma.prescription.findMany({ where: { doctorId }, select: { patientId: true } }),
    prisma.labTest.findMany({ where: { doctorId }, select: { patientId: true } }),
  ]);

  const patientIds = new Set<string>();
  appointments.forEach((a) => patientIds.add(a.patientId));
  prescriptions.forEach((p) => patientIds.add(p.patientId));
  labTests.forEach((l) => patientIds.add(l.patientId));
  messages.forEach((m) => {
    const other = m.senderId === doctorId ? m.receiverId : m.senderId;
    if (other !== doctorId) patientIds.add(other);
  });

  const patients = await prisma.user.findMany({
    where: { id: { in: Array.from(patientIds) }, role: 'PATIENT' },
    select: { id: true, name: true, phone: true },
    orderBy: { name: 'asc' },
  });

  res.json(patients);
};

export const listMyAvailability = async (req: Request, res: Response) => {
  const slots = await prisma.availability.findMany({
    where: { doctorId: req.user!.id },
    orderBy: { day: 'asc' },
  });
  res.json(slots);
};

export const addAvailabilitySlot = async (req: Request, res: Response) => {
  const { day, timeRange } = req.body as CreateAvailabilitySlotInput;
  const slot = await prisma.availability.create({
    data: { doctorId: req.user!.id, day, timeRange },
  });
  res.status(201).json(slot);
};

export const deleteAvailabilitySlot = async (req: Request, res: Response) => {
  const slot = await prisma.availability.findUnique({ where: { id: req.params.slotId as string } });
  if (!slot || slot.doctorId !== req.user!.id) {
    throw new ApiError(404, 'Availability slot not found');
  }
  await prisma.availability.delete({ where: { id: slot.id } });
  res.status(204).send();
};

// Delete every slot for a day at once — used by "Mark Unavailable".
export const clearAvailabilityDay = async (req: Request, res: Response) => {
  await prisma.availability.deleteMany({
    where: { doctorId: req.user!.id, day: req.params.day as string },
  });
  res.status(204).send();
};

export const listPatientEncounters = async (req: Request, res: Response) => {
  const patientId = req.params.patientId as string;
  const encounters = await prisma.encounter.findMany({
    where: { patientId, doctorId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json(encounters);
};

export const addPatientEncounter = async (req: Request, res: Response) => {
  const patientId = req.params.patientId as string;
  const { type, note, addProblem } = req.body as CreateEncounterInput;

  const patient = await prisma.user.findUnique({ where: { id: patientId } });
  if (!patient || patient.role !== 'PATIENT') {
    throw new ApiError(404, 'Patient not found');
  }

  const encounter = await prisma.encounter.create({
    data: { patientId, doctorId: req.user!.id, type, note },
  });

  if (addProblem) {
    await prisma.problem.create({ data: { patientId, name: addProblem } });
  }

  res.status(201).json(encounter);
};

export const listPatientProblems = async (req: Request, res: Response) => {
  const patientId = req.params.patientId as string;
  const problems = await prisma.problem.findMany({
    where: { patientId },
    orderBy: { since: 'desc' },
  });
  res.json(problems);
};
