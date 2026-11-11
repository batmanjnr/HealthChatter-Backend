import { z } from 'zod';
export declare const createAppointmentSchema: z.ZodObject<{
    doctorId: z.ZodString;
    scheduledAt: z.ZodCoercedDate<unknown>;
    type: z.ZodEnum<{
        IN_PERSON: "IN_PERSON";
        TELEMEDICINE: "TELEMEDICINE";
    }>;
}, z.core.$strip>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
//# sourceMappingURL=appointment.schema.d.ts.map