"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePhotographer } from "@/lib/dal";
import type { FormState } from "@/lib/form-state";
import { blockedDateSchema, windowSchema } from "./schema";
import { addBlockedDate, addWindow, AvailabilityError, removeBlockedDate, removeWindow } from "./service";

function refresh() {
  revalidatePath("/dashboard/availability");
  revalidatePath("/photographers", "layout");
}

async function run(fn: () => Promise<void>, okMessage: string): Promise<FormState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof AvailabilityError) return { fieldErrors: { [e.field]: [e.message] } };
    throw e;
  }
  refresh();
  return { ok: true, message: okMessage };
}

export async function addWindowAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePhotographer();
  const parsed = windowSchema.safeParse({
    weekday: formData.get("weekday"),
    startHour: formData.get("startHour"),
    endHour: formData.get("endHour"),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  return run(() => addWindow(user, parsed.data), "Window added.");
}

export async function addBlockedDateAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePhotographer();
  const parsed = blockedDateSchema.safeParse({ date: formData.get("date") });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  return run(() => addBlockedDate(user, parsed.data.date), "Date blocked.");
}

export async function removeWindowAction(formData: FormData) {
  const user = await requirePhotographer();
  await removeWindow(user, String(formData.get("id")));
  refresh();
}

export async function removeBlockedDateAction(formData: FormData) {
  const user = await requirePhotographer();
  await removeBlockedDate(user, String(formData.get("id")));
  refresh();
}
