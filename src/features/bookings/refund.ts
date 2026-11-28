// BR7: who may cancel what, and whether the deposit comes back. Pure; spec 05 table.
import type { BookingStatus, DepositStatus, Role } from "@prisma/client";

export const REFUND_WINDOW_MS = 48 * 60 * 60 * 1000;

export type CancelOutcome = { status: "CANCELLED"; depositStatus: Extract<DepositStatus, "REFUNDED" | "FORFEITED"> };
export type CancelRefusal = "not-allowed" | "started";

/** Full refund when cancelling at least 48h before the start (exactly 48h counts, P2). */
export function isRefundable(startsAt: Date, now: Date): boolean {
  return startsAt.getTime() - now.getTime() >= REFUND_WINDOW_MS;
}

export function cancelOutcome(
  booking: { status: BookingStatus; startsAt: Date },
  by: Role,
  now: Date,
): CancelOutcome | CancelRefusal {
  const started = booking.startsAt.getTime() <= now.getTime();

  if (by === "CLIENT") {
    // P3 + Q-EXP: nothing was accepted, so a pending request is always refunded, even after its start.
    if (booking.status === "PENDING") return { status: "CANCELLED", depositStatus: "REFUNDED" };
    if (booking.status === "CONFIRMED") {
      if (started) return "started";
      return { status: "CANCELLED", depositStatus: isRefundable(booking.startsAt, now) ? "REFUNDED" : "FORFEITED" };
    }
    return "not-allowed";
  }

  // Photographer: confirmed sessions only, always a full refund (C8). A pending request is declined (spec 04).
  if (booking.status !== "CONFIRMED") return "not-allowed";
  if (started) return "started";
  return { status: "CANCELLED", depositStatus: "REFUNDED" };
}

export const cancelRefusalMessage: Record<CancelRefusal, string> = {
  "not-allowed": "This booking was already cancelled or changed.",
  started: "This session has already started, so it can no longer be cancelled.",
};
