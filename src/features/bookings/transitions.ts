// TRD §4 status transitions, as pure functions. Spec 04: photographer answers a PENDING request.
import type { BookingStatus, DepositStatus } from "@prisma/client";

export type RespondAction = "accept" | "decline";
export type Transition = { status: BookingStatus; depositStatus: DepositStatus };
export type TransitionError = "not-pending" | "started";

export function respondTransition(
  booking: { status: BookingStatus; startsAt: Date },
  action: RespondAction,
  now: Date,
): Transition | TransitionError {
  if (booking.status !== "PENDING") return "not-pending"; // L6: answered once; CONFIRMED is cancelled, not declined
  if (action === "accept") {
    if (booking.startsAt.getTime() <= now.getTime()) return "started"; // Q-EXP: no accepting a past session
    return { status: "CONFIRMED", depositStatus: "PAID" };
  }
  return { status: "DECLINED", depositStatus: "REFUNDED" }; // PRD §6: full refund; allowed after start (Q-EXP)
}

export const transitionErrorMessage: Record<TransitionError, string> = {
  "not-pending": "This request was already answered or cancelled.",
  started: "This session has already started, so it can no longer be accepted. You can still decline it.",
};
