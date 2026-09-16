import { z } from 'zod';

export const updatePatientSchema = z.object({
  name: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
});

export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
