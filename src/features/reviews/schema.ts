import { z } from "zod";

// R1: 1–5 stars, optional short text (≤500). Empty text is stored as none.
export const reviewSchema = z.object({
  bookingId: z.string().min(1),
  rating: z.coerce.number({ error: "Choose 1 to 5 stars" }).int("Choose 1 to 5 stars").min(1, "Choose 1 to 5 stars").max(5, "Choose 1 to 5 stars"),
  text: z
    .string()
    .trim()
    .max(500, "Keep it under 500 characters")
    .transform((t) => (t.length ? t : null)),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
