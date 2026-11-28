import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import { addDays, dbToLocalDate, localDateOf, localDateToDb, toInstant } from "@/lib/time";
import { isFreeSlot, type Interval } from "@/features/availability/slots";
import { fakePaymentGateway, type PaymentGateway } from "./payment";
import { priceFor } from "./pricing";
import type { BookingInput, CancelExpectation } from "./schema";
import { respondTransition, transitionErrorMessage, type RespondAction } from "./transitions";
import { cancelOutcome, cancelRefusalMessage } from "./refund";
import { calendarDays, displayStatus, partitionDashboard } from "./dashboard";
import { notifyBookingEvent } from "@/features/notifications/service";
import { reviewRefusal } from "@/features/reviews/rules";

export class NotBookableError extends Error {
  constructor() {
    super("This time is no longer available. Please pick another time.");
    this.name = "NotBookableError";
  }
}
export class SlotTakenError extends Error {
  constructor() {
    super("Sorry, someone just requested this time. Please pick another time.");
    this.name = "SlotTakenError";
  }
}
export class PaymentDeclinedError extends Error {
  constructor() {
    super("Your card was declined. Nothing was charged.");
    this.name = "PaymentDeclinedError";
  }
}

import { HOLDING_STATUSES } from "./status";
export { HOLDING_STATUSES };

const H48_MS = 48 * 60 * 60 * 1000;

/** True if the DB rejected the insert because of the exclusion constraint (BR2). */
export function isOverlapViolation(e: unknown): boolean {
  const text = e instanceof Error ? e.message : String(e);
  return text.includes("Booking_no_overlap") || text.includes("23P01");
}

/** Start and end of every slot-holding booking of a photographer in [from, to). Nothing else (BR11). */
export async function getBusyIntervals(photographerId: string, from: Date, to: Date): Promise<Interval[]> {
  return db.booking.findMany({
    where: { photographerId, status: { in: [...HOLDING_STATUSES] }, startsAt: { lt: to }, endsAt: { gt: from } },
    select: { startsAt: true, endsAt: true },
  });
}

/**
 * Loads what a booking at `startsAt` for `lengthMinutes` needs and re-checks BR3/BR4 + busy.
 * Throws NotBookableError if the photographer is not listed, the length is not offered or the slot is not free.
 */
async function loadBookableSlot(photographerId: string, startsAt: Date, lengthMinutes: number, now: Date) {
  const date = localDateOf(startsAt);
  const p = await db.user.findFirst({
    where: { id: photographerId, role: "PHOTOGRAPHER", availabilityRules: { some: {} }, profile: { is: { sessionLengths: { isEmpty: false } } } },
    select: {
      id: true,
      name: true,
      profile: { select: { hourlyRateCents: true, sessionLengths: true } },
      availabilityRules: { select: { weekday: true, startMinute: true, endMinute: true } },
      blockedDates: { where: { date: localDateToDb(date) }, select: { date: true } },
    },
  });
  if (!p?.profile || !p.profile.sessionLengths.includes(lengthMinutes)) throw new NotBookableError();

  const busy = await getBusyIntervals(p.id, toInstant(date, 0), toInstant(addDays(date, 1), 0));
  const free = isFreeSlot({
    windows: p.availabilityRules,
    blockedDates: p.blockedDates.map((b) => dbToLocalDate(b.date)),
    busy,
    lengthMinutes,
    startsAt,
    now,
  });
  if (!free) throw new NotBookableError();

  const endsAt = new Date(startsAt.getTime() + lengthMinutes * 60_000);
  return {
    photographer: { id: p.id, name: p.name },
    startsAt,
    endsAt,
    lengthMinutes,
    price: priceFor(p.profile.hourlyRateCents, lengthMinutes),
    within48h: startsAt.getTime() - now.getTime() < H48_MS, // P4 warning
  };
}

/** For the book page: price and details, or null if the slot cannot be booked. */
export async function getBookingQuote(photographerId: string, startsAt: Date, lengthMinutes: number, now = new Date()) {
  try {
    return await loadBookableSlot(photographerId, startsAt, lengthMinutes, now);
  } catch (e) {
    if (e instanceof NotBookableError) return null;
    throw e;
  }
}

/**
 * BR1 + BR2 + BR5 + BR6: creates a PENDING booking and charges the 30% deposit, in one transaction.
 * Insert first (the DB refuses an overlap before anything is charged), then charge; a declined
 * card throws and rolls the insert back. Card data is never stored.
 */
export async function createBooking(
  user: CurrentUser,
  input: BookingInput,
  gateway: PaymentGateway = fakePaymentGateway,
  now = new Date(),
) {
  if (!can.createBooking(user)) throw new ForbiddenError();
  const slot = await loadBookableSlot(input.photographerId, input.startsAt, input.lengthMinutes, now);

  let created: { id: string };
  try {
    created = await db.$transaction(async (tx) => {
      // One booking transaction per photographer at a time. Without it, two concurrent requests
      // deadlock: B's insert waits on A's row (exclusion check) while A's paymentRef update re-checks
      // against B's row. With the lock, B waits, then hits a clean "Booking_no_overlap" (SlotTakenError).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slot.photographer.id}))`;
      const booking = await tx.booking.create({
        data: {
          clientId: user.id,
          photographerId: slot.photographer.id,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          location: input.location,
          note: input.note,
          clientPhone: input.clientPhone,
          status: "PENDING",
          hourlyRateCents: slot.price.hourlyRateCents,
          totalCents: slot.price.totalCents,
          depositCents: slot.price.depositCents,
          depositStatus: "PAID",
          paymentRef: "pending",
          shareToken: randomBytes(24).toString("base64url"), // ≥128 bits (TRD §8), used by spec 07
        },
        select: { id: true },
      });
      const charge = await gateway.charge({ amountCents: slot.price.depositCents, cardNumber: input.cardNumber });
      if (!charge.ok) throw new PaymentDeclinedError();
      await tx.booking.update({ where: { id: booking.id }, data: { paymentRef: charge.chargeId }, select: { id: true } });
      return booking;
    });
  } catch (e) {
    if (isOverlapViolation(e)) throw new SlotTakenError();
    throw e;
  }
  await notifyBookingEvent(created.id, "REQUESTED"); // after commit; never throws (N2)
  return created;
}

const listFields = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  depositCents: true,
  depositStatus: true,
  photographer: { select: { name: true } },
} as const;

// A22: upcoming = holding status and not yet ended, soonest first; everything else newest first.
export async function listMyBookings(user: CurrentUser, now = new Date()) {
  if (!can.useClientArea(user)) throw new ForbiddenError();
  const found = await db.booking.findMany({ where: { clientId: user.id }, orderBy: { startsAt: "asc" }, select: listFields });
  const rows = found.map((b) => ({ ...b, shownStatus: displayStatus(b.status, b.endsAt, now) })); // A27
  const isUpcoming = (b: (typeof rows)[number]) =>
    (HOLDING_STATUSES as readonly string[]).includes(b.status) && b.endsAt > now;
  return {
    upcoming: rows.filter(isUpcoming),
    other: rows.filter((b) => !isUpcoming(b)).reverse(), // newest first
  };
}

/** One booking for its client or photographer; null otherwise (no hint that it exists). */
export async function getBooking(user: CurrentUser, id: string) {
  const b = await db.booking.findUnique({
    where: { id },
    select: {
      id: true,
      clientId: true,
      photographerId: true,
      startsAt: true,
      endsAt: true,
      location: true,
      note: true,
      clientPhone: true,
      status: true,
      totalCents: true,
      depositCents: true,
      depositStatus: true,
      cancelledBy: true,
      shareToken: true, // only to this booking's client and photographer (spec 07, A5)
      review: { select: { rating: true, text: true, createdAt: true } }, // spec 09
      client: { select: { name: true } },
      photographer: { select: { name: true } },
    },
  });
  if (!b || !can.viewBooking(user, b)) return null;
  // Spec 05: what a cancel would do right now, shown before the user confirms (A25). Null = cannot cancel.
  const preview = can.cancelBooking(user, b) ? cancelOutcome(b, user.role, new Date()) : "not-allowed";
  const cancelPreview =
    typeof preview === "string" || (b.status !== "PENDING" && b.status !== "CONFIRMED")
      ? null
      : { expectedStatus: b.status, expectedDeposit: preview.depositStatus };
  // Spec 04: the photographer may answer a PENDING request; accept only before the start (Q-EXP).
  const canRespond = b.status === "PENDING" && can.respondToBooking(user, b);
  const shownStatus = displayStatus(b.status, b.endsAt, new Date()); // A27
  // Spec 09: the client may review a completed session once (BR14).
  const canReview = can.reviewBooking(user, b) && reviewRefusal({ ...b, hasReview: !!b.review }, new Date()) === null;
  return { ...b, shownStatus, canReview, canRespond, canAccept: canRespond && b.startsAt > new Date(), cancelPreview };
}

// ---- Spec 04: photographer answers a request ----

/** Expected business refusal; the message is shown to the user. */
export class BookingConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookingConflictError";
  }
}

/**
 * Accept or decline (BR8): the transition is decided by respondTransition, then written with a
 * conditional update (still PENDING, still this photographer's), so a stale tab or double click
 * cannot overwrite a newer state.
 */
export async function respondToBooking(user: CurrentUser, id: string, action: RespondAction, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id }, select: { photographerId: true, status: true, startsAt: true } });
  if (!b || !can.respondToBooking(user, b)) throw new ForbiddenError();

  const next = respondTransition(b, action, now);
  if (typeof next === "string") throw new BookingConflictError(transitionErrorMessage[next]);

  const { count } = await db.booking.updateMany({
    where: { id, photographerId: user.id, status: "PENDING", ...(action === "accept" ? { startsAt: { gt: now } } : {}) },
    data: next,
  });
  if (count === 0) throw new BookingConflictError(transitionErrorMessage["not-pending"]);
  await notifyBookingEvent(id, action === "accept" ? "ACCEPTED" : "DECLINED"); // never throws (N2)
  return next;
}

// ---- Spec 05: cancel ----

export const CANCEL_CHANGED = "This booking changed since you opened it. Please review it again before cancelling.";
export const CANCEL_OUTCOME_CHANGED =
  "The refund outcome changed since you opened this page (the 48-hour limit passed). Please review it again.";

/**
 * Client or photographer cancels (BR7 in refund.ts). The caller passes what the user saw in the
 * preview (status and refund outcome). If the booking's status or the refund outcome is no longer
 * what was shown, nothing is written (BR8, A25, P1): a stale tab can never forfeit a deposit the
 * screen promised to refund. The write is conditional on the expected status (and "not started"
 * for a confirmed session).
 */
export async function cancelBooking(user: CurrentUser, id: string, expected: CancelExpectation, now = new Date()) {
  const b = await db.booking.findUnique({
    where: { id },
    select: { clientId: true, photographerId: true, status: true, startsAt: true },
  });
  if (!b || !can.cancelBooking(user, b)) throw new ForbiddenError();
  if (b.status !== expected.expectedStatus) throw new BookingConflictError(CANCEL_CHANGED);

  const outcome = cancelOutcome(b, user.role, now);
  if (typeof outcome === "string") throw new BookingConflictError(cancelRefusalMessage[outcome]);
  if (outcome.depositStatus !== expected.expectedDeposit) throw new BookingConflictError(CANCEL_OUTCOME_CHANGED);

  const { count } = await db.booking.updateMany({
    where: { id, status: expected.expectedStatus, ...(expected.expectedStatus === "CONFIRMED" ? { startsAt: { gt: now } } : {}) },
    data: { ...outcome, cancelledBy: user.role },
  });
  if (count === 0) throw new BookingConflictError(CANCEL_CHANGED);
  await notifyBookingEvent(id, "CANCELLED"); // never throws (N2)
  return outcome;
}

// ---- Spec 06: dashboard ----

/**
 * Spec 06 (+ Requests from spec 04): ONE query for the photographer's bookings (explicit select),
 * split in code by the pure helpers in dashboard.ts.
 */
export async function getDashboard(user: CurrentUser, requestedMonth?: string, now = new Date()) {
  if (!can.usePhotographerArea(user)) throw new ForbiddenError();
  const month = requestedMonth ?? localDateOf(now).slice(0, 7);
  const rows = await db.booking.findMany({
    where: { photographerId: user.id },
    select: {
      id: true,
      status: true,
      startsAt: true,
      endsAt: true,
      location: true,
      note: true,
      depositCents: true,
      depositStatus: true,
      client: { select: { name: true } },
    },
  });
  const requests = rows
    .filter((r) => r.status === "PENDING")
    .sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime())
    .map((r) => ({ ...r, canAccept: r.startsAt > now })); // Q-EXP
  // History is capped at 100 in memory (A26): fine at MVP scale; a real app would page in the query.
  const { upcoming, history } = partitionDashboard(rows, now);
  const shown = rows.map((r) => ({ ...r, shownStatus: displayStatus(r.status, r.endsAt, now) })); // A27
  return {
    requests,
    upcoming,
    history: history.map((h) => ({ ...h, shownStatus: displayStatus(h.status, h.endsAt, now) })),
    calendar: calendarDays(shown, month),
    month,
    today: localDateOf(now),
  };
}
