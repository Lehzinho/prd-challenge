// Spec 08: writing the outbox and running reminders. Takes a Prisma client as a parameter (no
// "server-only"), so the reminder script can use it with its own client.
import type { PrismaClient } from "@prisma/client";
import { buildReminderMessages, dueForReminder, type BookingForMessages, type OutboxDraft } from "./messages";

type Db = Pick<PrismaClient, "booking" | "outboxMessage">;

/** Fields the message builders need. Only the two parties' name and email, never passwordHash. */
export const messageBookingSelect = {
  id: true,
  startsAt: true,
  endsAt: true,
  location: true,
  clientPhone: true,
  shareToken: true,
  status: true,
  depositCents: true,
  depositStatus: true,
  cancelledBy: true,
  createdAt: true,
  client: { select: { id: true, name: true, email: true } },
  photographer: { select: { id: true, name: true, email: true } },
} as const;

/** Idempotent (BR13): a message whose dedupeKey already exists is skipped. Returns how many were written. */
export async function writeOutbox(db: Pick<PrismaClient, "outboxMessage">, drafts: OutboxDraft[]): Promise<number> {
  if (drafts.length === 0) return 0;
  const { count } = await db.outboxMessage.createMany({ data: drafts, skipDuplicates: true });
  return count;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** `npm run reminders` (N3): confirmed sessions starting within 24h get their reminders, once. */
export async function runReminders(db: Db, now = new Date()) {
  const candidates: BookingForMessages[] = await db.booking.findMany({
    where: { status: "CONFIRMED", startsAt: { gt: now, lte: new Date(now.getTime() + DAY_MS) } },
    select: messageBookingSelect,
  });
  const due = candidates.filter((b) => dueForReminder(b, now));
  const written = await writeOutbox(db, due.flatMap(buildReminderMessages));
  return { checked: candidates.length, due: due.length, written };
}
