import { z } from "zod";
import { isLocalDate } from "@/lib/time";

// T5: whole hours, start < end, never crosses midnight (end ≤ 24).
export const windowSchema = z
  .object({
    weekday: z.coerce.number().int().min(0, "Choose a day").max(6, "Choose a day"),
    startHour: z.coerce.number().int().min(0, "Choose a start time").max(23, "Choose a start time"),
    endHour: z.coerce.number().int().min(1, "Choose an end time").max(24, "Choose an end time"),
  })
  .refine((w) => w.endHour > w.startHour, { path: ["endHour"], message: "End must be after start" })
  .transform((w) => ({ weekday: w.weekday, startMinute: w.startHour * 60, endMinute: w.endHour * 60 }));

export const blockedDateSchema = z.object({
  date: z.string().refine(isLocalDate, "Enter a valid date"),
});

export type WindowInput = z.infer<typeof windowSchema>;
