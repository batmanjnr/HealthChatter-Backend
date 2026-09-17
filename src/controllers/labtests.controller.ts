import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import type { CreateLabTestInput } from '../schemas/labtest.schema.js';

export const orderLabTest = async (req: Request, res: Response) => {
  const { patientId, testType } = req.body as CreateLabTestInput;

  const patient = await prisma.user.findUnique({ where: { id: patientId } });
  if (!patient || patient.role !== 'PATIENT') {
    throw new ApiError(404, 'Patient not found');
  }

  const labTest = await prisma.labTest.create({
    data: {
      patientId,
      doctorId: req.user!.id,
      testType,
    },
  });

  res.status(201).json(labTest);
};

export const listLabTests = async (req: Request, res: Response) => {
  const { id, role } = req.user!;

  const labTests = await prisma.labTest.findMany({
    where: role === 'PATIENT' ? { patientId: id } : { doctorId: id },
    orderBy: { createdAt: 'desc' },
    include: {
      patient: { select: { id: true, name: true } },
      doctor: { select: { id: true, name: true, doctorProfile: { select: { specialty: true } } } },
    },
  });

  res.json(labTests);
};
