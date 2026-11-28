// Edge-safe: used by proxy.ts and by session.ts. No Node-only imports here.
import { SignJWT, jwtVerify } from "jose";

export type Role = "CLIENT" | "PHOTOGRAPHER";
export type SessionPayload = { userId: string; role: Role; expiresAt: string };

export const SESSION_COOKIE = "session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set (32+ chars)");
  }
  return new TextEncoder().encode(secret);
}

export async function encrypt(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
}

export async function decrypt(token: string | undefined) {
  if (!token) return null;
  try {
    // key() inside try: a missing secret means "no session", not a crash in proxy.ts
    const { payload } = await jwtVerify<SessionPayload>(token, key(), {
      algorithms: ["HS256"],
    });
    return payload;
  } catch {
    return null;
  }
}
