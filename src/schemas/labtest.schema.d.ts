import { z } from 'zod';
export declare const createLabTestSchema: z.ZodObject<{
    patientId: z.ZodString;
    testType: z.ZodString;
}, z.core.$strip>;
export type CreateLabTestInput = z.infer<typeof createLabTestSchema>;
//# sourceMappingURL=labtest.schema.d.ts.map