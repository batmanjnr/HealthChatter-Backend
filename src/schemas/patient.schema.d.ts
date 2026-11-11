import { z } from 'zod';
export declare const updatePatientSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
//# sourceMappingURL=patient.schema.d.ts.map