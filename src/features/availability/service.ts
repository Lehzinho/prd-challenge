import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import { dbToLocalDate, localDateOf, localDateToDb, type LocalDate } from "@/lib/time";
import { overlaps } from "./slots";
import type { WindowInput } from "./schema";

/** Expected rule violation; the message is shown to the user. */
export class AvailabilityError extends Error {
  constructor(
    message: string,
    readonly field: string,
  ) {
    super(message);
    this.name = "AvailabilityError";
  }
}

/** Pure: a new window may not overlap another on the same weekday (touching is fine). */
export function windowConflicts(existing: WindowInput[], candidate: WindowInput): boolean {
  return existing.some(
    (w) =>
      w.weekday === candidate.weekday &&
      overlaps({ start: w.startMinute, end: w.endMinute }, { start: candidate.startMinute, end: candidate.endMinute }),
  );
}

/** Pure: A17, blocked dates must be today or later (São Paulo). */
export function isTodayOrLater(date: LocalDate, now: Date): boolean {
  return date >= localDateOf(now);
}

export async function getOwnAvailability(user: CurrentUser, now = new Date()) {
  if (!can.usePhotographerArea(user)) throw new ForbiddenError();
  const [windows, blocked] = await Promise.all([
    db.availabilityRule.findMany({
      where: { photographerId: user.id },
      orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
      select: { id: true, weekday: true, startMinute: true, endMinute: true },
    }),
    db.blockedDate.findMany({
      where: { photographerId: user.id, date: { gte: localDateToDb(localDateOf(now)) } },
      orderBy: { date: "asc" },
      select: { id: true, date: true },
    }),
  ]);
  return { windows, blockedDates: blocked.map((b) => ({ id: b.id, date: dbToLocalDate(b.date) })) };
}

export async function addWindow(user: CurrentUser, input: WindowInput) {
  if (!can.editSchedule(user, user.id)) throw new ForbiddenError();
  const existing = await db.availabilityRule.findMany({
    where: { photographerId: user.id, weekday: input.weekday },
    select: { weekday: true, startMinute: true, endMinute: true },
  });
  if (windowConflicts(existing, input)) {
    throw new AvailabilityError("This overlaps another window on the same day.", "startHour");
  }
  await db.availabilityRule.create({ data: { photographerId: user.id, ...input }, select: { id: true } });
}

// A row that no longer exists (double click, second tab) is a no-op; someone else's row is forbidden.
export async function removeWindow(user: CurrentUser, id: string) {
  const row = await db.availabilityRule.findUnique({ where: { id }, select: { photographerId: true } });
  if (!row) return;
  if (!can.editSchedule(user, row.photographerId)) throw new ForbiddenError();
  await db.availabilityRule.delete({ where: { id }, select: { id: true } });
}

export async function addBlockedDate(user: CurrentUser, date: LocalDate, now = new Date()) {
  if (!can.editSchedule(user, user.id)) throw new ForbiddenError();
  if (!isTodayOrLater(date, now)) throw new AvailabilityError("Choose today or a later date.", "date");
  try {
    await db.blockedDate.create({
      data: { photographerId: user.id, date: localDateToDb(date) },
      select: { id: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AvailabilityError("This date is already blocked.", "date");
    }
    throw e;
  }
}

export async function removeBlockedDate(user: CurrentUser, id: string) {
  const row = await db.blockedDate.findUnique({ where: { id }, select: { photographerId: true } });
  if (!row) return;
  if (!can.editSchedule(user, row.photographerId)) throw new ForbiddenError();
  await db.blockedDate.delete({ where: { id }, select: { id: true } });
}
