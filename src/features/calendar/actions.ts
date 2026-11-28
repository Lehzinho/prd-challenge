"use server";

import { revalidatePath } from "next/cache";
import { requirePhotographer } from "@/lib/dal";
import type { FormState } from "@/lib/form-state";
import { ForbiddenError } from "@/lib/permissions";
import { resetIcsToken } from "./service";

export async function resetIcsTokenAction(): Promise<FormState> {
  const user = await requirePhotographer();
  try {
    await resetIcsToken(user);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: e.message };
    throw e;
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "New link created. The old link no longer works: update your calendar subscription." };
}
