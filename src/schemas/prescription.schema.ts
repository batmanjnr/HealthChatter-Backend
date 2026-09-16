import { z } from 'zod';

export const createPrescriptionSchema = z.object({
  patientId: z.string().uuid(),
  medication: z.string().trim().min(1),
  dosage: z.string().trim().min(1),
  instructions: z.string().trim().min(1),
});

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
