import { z } from "zod";
import { localDateOf } from "@/lib/time";

const digits = (s: string) => s.replace(/[\s-]/g, "");

/** `MM/YY` not before the current São Paulo month (A21, TIME-1). */
export function isExpiryValid(value: string, now: Date): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const [nowYear, nowMonth] = localDateOf(now).split("-").map(Number);
  return year * 12 + month >= nowYear * 12 + nowMonth;
}

export const bookingSchema = z.object({
  photographerId: z.string().min(1),
  startsAt: z.iso.datetime({ message: "Pick a time" }).transform((s) => new Date(s)),
  lengthMinutes: z.coerce.number().int().pipe(z.union([z.literal(60), z.literal(120), z.literal(180), z.literal(240)])),
  location: z.string().trim().min(1, "Enter the shoot location").max(200, "Location is too long (max 200)"),
  note: z.string().trim().min(1, "Add a short note: type of shoot, number of people").max(500, "Note is too long (max 500)"),
  // C3: E.164 after removing spaces, dashes and parentheses.
  clientPhone: z
    .string()
    .transform((s) => s.replace(/[\s\-()]/g, ""))
    .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter the phone with country code, e.g. +55 11 98765-4321")),
  cardNumber: z
    .string()
    .transform(digits)
    .pipe(z.string().regex(/^\d{12,19}$/, "Enter a card number")),
  cardExpiry: z.string().refine((v) => isExpiryValid(v, new Date()), "Enter a valid expiry, MM/YY"),
  cardCvc: z.string().trim().regex(/^\d{3,4}$/, "Enter the 3 or 4 digit CVC"),
});

export type BookingInput = z.infer<typeof bookingSchema>;

// Spec 05: what the user saw in the cancel preview (A25). The server refuses if either changed (BR8).
export const cancelSchema = z.object({
  id: z.string().min(1),
  expectedStatus: z.enum(["PENDING", "CONFIRMED"]),
  expectedDeposit: z.enum(["REFUNDED", "FORFEITED"]),
});
export type CancelExpectation = Omit<z.infer<typeof cancelSchema>, "id">;
