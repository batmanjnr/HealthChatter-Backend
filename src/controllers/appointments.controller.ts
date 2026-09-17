import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import type { CreateAppointmentInput } from '../schemas/appointment.schema.js';

export const listAppointments = async (req: Request, res: Response) => {
  const { id, role } = req.user!;

  const appointments = await prisma.appointment.findMany({
    where: role === 'PATIENT' ? { patientId: id } : { doctorId: id },
    orderBy: { scheduledAt: 'desc' },
    include: {
      patient: { select: { id: true, name: true } },
      doctor: { select: { id: true, name: true, doctorProfile: { select: { specialty: true } } } },
    },
  });

  res.json(appointments);
};

export const bookAppointment = async (req: Request, res: Response) => {
  const { doctorId, scheduledAt, type } = req.body as CreateAppointmentInput;

  const doctorProfile = await prisma.doctorProfile.findUnique({ where: { userId: doctorId } });
  if (!doctorProfile) {
    throw new ApiError(404, 'Doctor not found');
  }
  if (doctorProfile.verificationStatus !== 'VERIFIED') {
    throw new ApiError(400, 'This doctor is not yet verified and cannot accept appointments');
  }

  try {
    const appointment = await prisma.appointment.create({
      data: {
        patientId: req.user!.id,
        doctorId,
        scheduledAt,
        type,
      },
    });
    res.status(201).json(appointment);
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
      throw new ApiError(409, 'This doctor already has an appointment at that time');
    }
    throw err;
  }
};

const loadOwnedAppointment = async (id: string, req: Request) => {
  const appointment = await prisma.appointment.findUnique({ where: { id } });
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }
  const { id: userId, role } = req.user!;
  const owns =
    (role === 'PATIENT' && appointment.patientId === userId) ||
    (role === 'DOCTOR' && appointment.doctorId === userId);
  if (!owns) {
    throw new ApiError(403, 'You do not have access to this appointment');
  }
  return appointment;
};

export const confirmAppointment = async (req: Request, res: Response) => {
  if (req.user!.role !== 'DOCTOR') {
    throw new ApiError(403, 'Only the assigned doctor can confirm an appointment');
  }
  const appointment = await loadOwnedAppointment(req.params.id as string, req);

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status: 'CONFIRMED' },
  });
  res.json(updated);
};

export const cancelAppointment = async (req: Request, res: Response) => {
  const appointment = await loadOwnedAppointment(req.params.id as string, req);

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status: 'CANCELLED' },
  });
  res.json(updated);
};
