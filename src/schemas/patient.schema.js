import { z } from 'zod';
export const updatePatientSchema = z.object({
    name: z.string().trim().min(1).optional(),
    phone: z.string().trim().min(1).optional(),
});
//# sourceMappingURL=patient.schema.js.map