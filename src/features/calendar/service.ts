import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import { shareTokenSchema } from "@/features/share/schema";
import { buildIcs } from "./ics";

/** 24 random bytes in base64url = 32 chars (TRD §8), same shape as share tokens. */
export const newIcsToken = () => randomBytes(24).toString("base64url");

/**
 * Public by token (AUTH-PUB, S1). Returns the .ics text, or null for a malformed/unknown token.
 * Selects only what the feed shows (A31): no phone, no money, no email.
 */
export async function getCalendarFeed(token: string, now = new Date()): Promise<string | null> {
  if (!shareTokenSchema.safeParse(token).success) return null;
  const profile = await db.photographerProfile.findUnique({
    where: { icsToken: token },
    select: {
      user: {
        select: {
          name: true,
          bookingsReceived: {
            where: { status: "CONFIRMED" },
            orderBy: { startsAt: "asc" },
            select: { id: true, startsAt: true, endsAt: true, location: true, note: true, client: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!profile) return null;
  const events = profile.user.bookingsReceived.map((b) => ({ ...b, clientName: b.client.name }));
  return buildIcs(profile.user.name, events, now);
}

/** The photographer's own feed token, for the dashboard. Null if the profile is not saved yet. */
export async function getOwnIcsToken(user: CurrentUser): Promise<string | null> {
  if (!can.usePhotographerArea(user)) throw new ForbiddenError();
  const p = await db.photographerProfile.findUnique({ where: { userId: user.id }, select: { icsToken: true } });
  return p?.icsToken ?? null;
}

/** A31 "Reset link": a new token; the old feed URL stops working at once. */
export async function resetIcsToken(user: CurrentUser): Promise<string> {
  if (!can.editSchedule(user, user.id)) throw new ForbiddenError();
  const icsToken = newIcsToken();
  const { count } = await db.photographerProfile.updateMany({ where: { userId: user.id }, data: { icsToken } });
  if (count === 0) throw new ForbiddenError("Save your profile first to get a calendar link.");
  return icsToken;
}
