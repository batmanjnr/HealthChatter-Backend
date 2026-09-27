import { z } from 'zod';

export const upsertHealthProfileSchema = z.object({
  dateOfBirth: z.iso.date().optional(),
  gender: z.enum(['Female', 'Male', 'Prefer not to say']).optional(),
  state: z.string().trim().min(1).optional(),
  city: z.string().trim().min(1).optional(),
  age: z.number().int().min(0).max(150).optional(),
  genotype: z.enum(['AA', 'AS', 'SS', 'AC']).optional(),
  bloodGroup: z.enum(['O+', 'A+', 'B+', 'AB+']).optional(),
  conditions: z.string().trim().max(1000).optional(),
  allergies: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  coverageType: z.string().trim().min(1).max(100).optional(),
  policyId: z.string().trim().max(100).optional(),
});

export type UpsertHealthProfileInput = z.infer<typeof upsertHealthProfileSchema>;
