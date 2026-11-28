import "server-only";
import { db } from "@/lib/db";
import { shareTokenSchema } from "./schema";
import { toPublicView } from "./view";

/**
 * Public by design (ASSUMPTIONS AUTH-PUB): no session. Selects only what toPublicView needs;
 * the client's phone, email, name, the note and money are never read (BR10, DEV-2).
 */
export async function getSharedBooking(token: string, now = new Date()) {
  if (!shareTokenSchema.safeParse(token).success) return null;
  const row = await db.booking.findUnique({
    where: { shareToken: token },
    select: { status: true, startsAt: true, endsAt: true, location: true, photographer: { select: { name: true } } },
  });
  return row ? toPublicView(row, now) : null;
}
