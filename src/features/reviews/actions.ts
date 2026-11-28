"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireClient } from "@/lib/dal";
import { ForbiddenError } from "@/lib/permissions";
import type { FormState } from "@/lib/form-state";
import { reviewSchema } from "./schema";
import { createReview, ReviewConflictError } from "./service";

export async function createReviewAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireClient();
  const values = { text: String(formData.get("text") ?? ""), rating: String(formData.get("rating") ?? "") };
  const parsed = reviewSchema.safeParse({
    bookingId: formData.get("bookingId"),
    rating: formData.get("rating") ?? undefined,
    text: values.text,
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await createReview(user, parsed.data);
  } catch (e) {
    if (e instanceof ReviewConflictError) return { message: e.message, values };
    if (e instanceof ForbiddenError) return { message: "Booking not found." };
    throw e;
  }
  revalidatePath(`/bookings/${parsed.data.bookingId}`);
  revalidatePath("/photographers", "layout");
  return { ok: true, message: "Thanks, your review is posted." };
}
