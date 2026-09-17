import { z } from 'zod';

export const createReferralSchema = z.object({
  patientId: z.string().uuid(),
  toDoctorId: z.string().uuid().optional(),
  toSpecialty: z.string().trim().min(1),
  toFacility: z.string().trim().min(1),
  reason: z.string().trim().min(1),
});

export type CreateReferralInput = z.infer<typeof createReferralSchema>;
