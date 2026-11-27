"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { ForbiddenError } from "@/lib/permissions";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { createTaskSchema, updateStatusSchema } from "./schema";
import { createTask, updateTaskStatus } from "./service";

export async function createTaskAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser(); // auth check lives here, not only in proxy
  const parsed = createTaskSchema.safeParse({
    title: formData.get("title"),
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  await createTask(user, parsed.data);
  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function updateStatusAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const parsed = updateStatusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { message: "Invalid request." };
  try {
    await updateTaskStatus(user, parsed.data.id, parsed.data.status);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: e.message };
    return { message: e instanceof Error ? e.message : "Something went wrong." };
  }
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true };
}
