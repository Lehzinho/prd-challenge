"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, deleteSession } from "@/lib/session";
import { roleHome } from "@/lib/permissions";
import type { FormState } from "@/lib/form-state";
import { loginSchema, signupSchema } from "./schema";
import { createUser, EmailTakenError, verifyCredentials } from "./service";

// Public by design (ASSUMPTIONS AUTH-PUB): these create the session.

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const user = await verifyCredentials(parsed.data);
  // One generic message for wrong email or wrong password (no user enumeration on login).
  if (!user) return { message: "Invalid email or password." };

  await createSession(user.id, user.role);
  redirect(roleHome(user.role));
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  };
  // Keep what the user typed (never the password) so an error does not wipe the form.
  const values = {
    name: typeof raw.name === "string" ? raw.name : "",
    email: typeof raw.email === "string" ? raw.email : "",
    role: typeof raw.role === "string" ? raw.role : "",
  };

  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  let user;
  try {
    user = await createUser(parsed.data);
  } catch (e) {
    if (e instanceof EmailTakenError) return { fieldErrors: { email: [e.message] }, values };
    console.error("signup failed", e);
    return { message: "Something went wrong. Please try again.", values };
  }

  await createSession(user.id, user.role);
  redirect(roleHome(user.role));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
