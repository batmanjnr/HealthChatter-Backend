import { z } from 'zod';
export declare const upsertHealthProfileSchema: z.ZodObject<{
    dateOfBirth: z.ZodOptional<z.ZodISODate>;
    gender: z.ZodOptional<z.ZodEnum<{
        Female: "Female";
        Male: "Male";
        "Prefer not to say": "Prefer not to say";
    }>>;
    state: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    age: z.ZodOptional<z.ZodNumber>;
    genotype: z.ZodOptional<z.ZodEnum<{
        AA: "AA";
        AC: "AC";
        AS: "AS";
        SS: "SS";
    }>>;
    bloodGroup: z.ZodOptional<z.ZodEnum<{
        "A+": "A+";
        "AB+": "AB+";
        "B+": "B+";
        "O+": "O+";
    }>>;
    conditions: z.ZodOptional<z.ZodString>;
    coverageType: z.ZodOptional<z.ZodString>;
    policyId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type UpsertHealthProfileInput = z.infer<typeof upsertHealthProfileSchema>;
//# sourceMappingURL=healthProfile.schema.d.ts.map