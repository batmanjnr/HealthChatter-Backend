import { z } from 'zod';
export declare const createAvailabilitySlotSchema: z.ZodObject<{
    day: z.ZodString;
    timeRange: z.ZodString;
}, z.core.$strip>;
export type CreateAvailabilitySlotInput = z.infer<typeof createAvailabilitySlotSchema>;
//# sourceMappingURL=availability.schema.d.ts.map