import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import type { CreateDoctorProfileInput, UpdateDoctorInput } from '../schemas/doctor.schema.js';

export const getMe = async (req: Request, res: Response) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: { doctorProfile: true },
  });
  res.json(user);
};

export const createProfile = async (req: Request, res: Response) => {
  const { specialty, licenseNumber } = req.body as CreateDoctorProfileInput;

  const existing = await prisma.doctorProfile.findUnique({ where: { userId: req.user!.id } });
  if (existing) {
    throw new ApiError(409, 'Doctor profile already exists');
  }

  const profile = await prisma.doctorProfile.create({
    data: { userId: req.user!.id, specialty, licenseNumber },
  });

  res.status(201).json(profile);
};

export const updateMe = async (req: Request, res: Response) => {
  const { name, phone, specialty } = req.body as UpdateDoctorInput;

  if (specialty !== undefined) {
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
      ...(specialty !== undefined ? { doctorProfile: { update: { specialty } } } : {}),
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
