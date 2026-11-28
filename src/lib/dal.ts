import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { decrypt, SESSION_COOKIE } from "./session-token";
import { can, roleHome } from "./permissions";

// Data Access Layer: the real auth check. proxy.ts is only an optimistic redirect.
// Every page, server action and route handler that touches data calls one of these.

// Returns the logged-in user, or null (no cookie, bad cookie, or user no longer exists).
export const getOptionalUser = cache(async () => {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.userId) return null;
  return db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, role: true }, // DTO: never return passwordHash
  });
});

export const getCurrentUser = cache(async () => {
  const user = await getOptionalUser();
  if (!user) redirect("/login");
  return user;
});

export type CurrentUser = Awaited<ReturnType<typeof getCurrentUser>>;

// Role areas (spec 01). A wrong-role visit goes to the user's own home (ASSUMPTIONS A11).
export async function requireClient() {
  const user = await getCurrentUser();
  if (!can.useClientArea(user)) redirect(roleHome(user.role));
  return user;
}

export async function requirePhotographer() {
  const user = await getCurrentUser();
  if (!can.usePhotographerArea(user)) redirect(roleHome(user.role));
  return user;
}
