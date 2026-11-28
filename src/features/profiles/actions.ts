"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePhotographer } from "@/lib/dal";
import type { FormState } from "@/lib/form-state";
import { profileSchema } from "./schema";
import { saveProfile } from "./service";

export async function saveProfileAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePhotographer();
  const raw = {
    name: formData.get("name"),
    city: formData.get("city"),
    bio: formData.get("bio"),
    hourlyRate: formData.get("hourlyRate"),
    sessionLengths: formData.getAll("sessionLengths"),
  };
  const values = {
    name: String(raw.name ?? ""),
    city: String(raw.city ?? ""),
    bio: String(raw.bio ?? ""),
    hourlyRate: String(raw.hourlyRate ?? ""),
    sessionLengths: raw.sessionLengths.map(String).join(","),
  };
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  await saveProfile(user, parsed.data);
  revalidatePath("/dashboard/profile");
  revalidatePath("/photographers", "layout");
  return { ok: true, message: "Profile saved.", values };
}
