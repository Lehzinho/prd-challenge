"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireClient, requirePhotographer } from "@/lib/dal";
import type { FormState } from "@/lib/form-state";
import { ForbiddenError } from "@/lib/permissions";
import { bookingSchema } from "./schema";
import {
  BookingConflictError,
  createBooking,
  NotBookableError,
  PaymentDeclinedError,
  respondToBooking,
  SlotTakenError,
} from "./service";

export async function createBookingAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireClient();
  const field = (k: string) => String(formData.get(k) ?? "");
  // Re-filled after an error. Card fields are never echoed back.
  const values = { location: field("location"), note: field("note"), clientPhone: field("clientPhone") };

  const parsed = bookingSchema.safeParse({
    photographerId: field("photographerId"),
    startsAt: field("startsAt"),
    lengthMinutes: field("lengthMinutes"),
    location: values.location,
    note: values.note,
    clientPhone: values.clientPhone,
    cardNumber: field("cardNumber"),
    cardExpiry: field("cardExpiry"),
    cardCvc: field("cardCvc"),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  let id: string;
  try {
    ({ id } = await createBooking(user, parsed.data));
  } catch (e) {
    if (e instanceof NotBookableError || e instanceof SlotTakenError || e instanceof PaymentDeclinedError) {
      return { message: e.message, values };
    }
    throw e;
  }
  revalidatePath(`/photographers/${parsed.data.photographerId}`);
  revalidatePath("/bookings");
  redirect(`/bookings/${id}?new=1`);
}

// ---- Spec 04 ----

export async function respondAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePhotographer();
  const id = String(formData.get("id") ?? "");
  const action = formData.get("action");
  if (action !== "accept" && action !== "decline") return { message: "Choose accept or decline." };
  try {
    await respondToBooking(user, id, action);
  } catch (e) {
    if (e instanceof BookingConflictError) return { message: e.message };
    // Unknown id or someone else's booking: same message, so it does not reveal that the booking exists.
    if (e instanceof ForbiddenError) return { message: "This request was already answered or cancelled." };
    throw e;
  }
  revalidatePath("/dashboard");
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/photographers", "layout"); // a decline frees the slot
  return { ok: true, message: action === "accept" ? "Request accepted." : "Request declined. The client gets a full refund." };
}
