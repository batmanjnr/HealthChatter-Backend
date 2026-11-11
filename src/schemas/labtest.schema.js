import { z } from 'zod';
export const createLabTestSchema = z.object({
    patientId: z.string().uuid(),
    testType: z.string().trim().min(1),
});
//# sourceMappingURL=labtest.schema.js.map