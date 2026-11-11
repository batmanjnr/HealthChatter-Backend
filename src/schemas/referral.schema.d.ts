import { z } from 'zod';
export declare const createReferralSchema: z.ZodObject<{
    patientId: z.ZodString;
    toDoctorId: z.ZodOptional<z.ZodString>;
    toSpecialty: z.ZodString;
    toFacility: z.ZodString;
    reason: z.ZodString;
}, z.core.$strip>;
export type CreateReferralInput = z.infer<typeof createReferralSchema>;
//# sourceMappingURL=referral.schema.d.ts.map