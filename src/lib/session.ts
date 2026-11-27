import "server-only";
import { cookies } from "next/headers";
import { encrypt, SESSION_COOKIE, SESSION_TTL_MS, type Role } from "./session-token";

export async function createSession(userId: string, role: Role) {
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  const token = await encrypt({ userId, role, expiresAt: expires.toISOString() });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
