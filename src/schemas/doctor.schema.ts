import { z } from 'zod';

export const createDoctorProfileSchema = z.object({
  specialty: z.string().trim().min(1),
  hospital: z.string().trim().min(1).optional(),
  licenseNumber: z.string().trim().min(1),
});

export const updateDoctorSchema = z.object({
  name: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  specialty: z.string().trim().min(1).optional(),
  hospital: z.string().trim().min(1).optional(),
});

export type CreateDoctorProfileInput = z.infer<typeof createDoctorProfileSchema>;
export type UpdateDoctorInput = z.infer<typeof updateDoctorSchema>;
