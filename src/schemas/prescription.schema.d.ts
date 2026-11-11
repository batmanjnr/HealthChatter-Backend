import { z } from 'zod';
export declare const createPrescriptionSchema: z.ZodObject<{
    patientId: z.ZodString;
    medication: z.ZodString;
    dosage: z.ZodString;
    instructions: z.ZodString;
}, z.core.$strip>;
export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
//# sourceMappingURL=prescription.schema.d.ts.map