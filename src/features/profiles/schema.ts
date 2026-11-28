import { z } from "zod";
import { parseReaisToCents } from "@/lib/money";

export const MIN_RATE_CENTS = 100; // A14: R$ 1,00
export const MAX_RATE_CENTS = 1_000_000; // A14: R$ 10.000,00

const text = (max: number, empty: string, long: string) => z.string().trim().min(1, empty).max(max, long);

export const profileSchema = z.object({
  name: text(80, "Enter your name", "Name is too long"),
  city: text(80, "Enter your city", "City is too long"),
  bio: text(1000, "Write a short bio", "Bio is too long (max 1000 characters)"),
  hourlyRate: z.string().transform((value, ctx) => {
    const cents = parseReaisToCents(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Enter an amount like 250 or 250,50" });
      return z.NEVER;
    }
    if (cents < MIN_RATE_CENTS || cents > MAX_RATE_CENTS) {
      ctx.addIssue({ code: "custom", message: "Rate must be between R$ 1,00 and R$ 10.000,00" });
      return z.NEVER;
    }
    return cents;
  }),
  sessionLengths: z
    .array(z.enum(["60", "120", "180", "240"], { error: "Choose at least one session length" }))
    .min(1, "Choose at least one session length")
    .transform((values) => [...new Set(values.map(Number))].sort((a, b) => a - b)),
});

export type ProfileInput = z.infer<typeof profileSchema>;
