import { z } from 'zod';
export declare const createEncounterSchema: z.ZodObject<{
    type: z.ZodEnum<{
        IN_PERSON: "IN_PERSON";
        TELEMEDICINE: "TELEMEDICINE";
    }>;
    note: z.ZodString;
    addProblem: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CreateEncounterInput = z.infer<typeof createEncounterSchema>;
//# sourceMappingURL=encounter.schema.d.ts.map