import { z } from 'zod';
export const createEncounterSchema = z.object({
    type: z.enum(['IN_PERSON', 'TELEMEDICINE']),
    note: z.string().trim().min(1),
    addProblem: z.string().trim().min(1).optional(),
});
//# sourceMappingURL=encounter.schema.js.map