import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/dal";
import { buildEventMessages, type EventKind } from "./messages";
import { messageBookingSelect, writeOutbox } from "./outbox";

/**
 * BR12 / N2: emails both parties about a booking event. Called after the booking change has
 * committed. Never throws: a failed outbox write is logged and must not undo or fail the booking.
 */
export async function notifyBookingEvent(bookingId: string, kind: EventKind): Promise<void> {
  try {
    const b = await db.booking.findUnique({ where: { id: bookingId }, select: messageBookingSelect });
    if (!b) return;
    await writeOutbox(db, buildEventMessages(kind, b));
  } catch (e) {
    console.error(`[outbox] could not write ${kind} for booking ${bookingId}`, e);
  }
}

/** N5: a user sees only messages addressed to them, newest first. */
export async function listMyMessages(user: CurrentUser) {
  return db.outboxMessage.findMany({
    where: { recipientId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, channel: true, kind: true, to: true, subject: true, body: true, createdAt: true, bookingId: true },
  });
}
