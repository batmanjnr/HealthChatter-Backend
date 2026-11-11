import { z } from 'zod';
export const createAvailabilitySlotSchema = z.object({
    day: z.string().trim().min(1),
    timeRange: z.string().trim().min(1),
});
//# sourceMappingURL=availability.schema.js.map