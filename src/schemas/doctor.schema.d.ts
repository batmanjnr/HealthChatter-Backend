import { z } from 'zod';
export declare const createDoctorProfileSchema: z.ZodObject<{
    specialty: z.ZodString;
    hospital: z.ZodOptional<z.ZodString>;
    licenseNumber: z.ZodString;
}, z.core.$strip>;
export declare const updateDoctorSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
    specialty: z.ZodOptional<z.ZodString>;
    hospital: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CreateDoctorProfileInput = z.infer<typeof createDoctorProfileSchema>;
export type UpdateDoctorInput = z.infer<typeof updateDoctorSchema>;
//# sourceMappingURL=doctor.schema.d.ts.map