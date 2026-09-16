import { z } from 'zod';

export const createAppointmentSchema = z.object({
  doctorId: z.string().uuid(),
  scheduledAt: z.coerce.date(),
  type: z.enum(['IN_PERSON', 'TELEMEDICINE']),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
