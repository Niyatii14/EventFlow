
import { z } from "zod";

export const createEventSchema = z.object({
    eventType: z
    .string()
    .trim()
    .min(3, "Event type must contain at least 3 characters")
    .max(100, "Event type cannot exceed 100 characters"),

    payload: z.record(z.string(), z.unknown()),
});

export type CreateEventInput = z.infer<
    typeof createEventSchema
>;
