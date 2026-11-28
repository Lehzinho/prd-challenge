import { describe, expect, it } from "vitest";
import { cancelOutcome, isRefundable, REFUND_WINDOW_MS } from "./refund";

// Spec 05 (BR7, P1–P3, C8, Q-EXP).
const now = new Date("2026-12-01T12:00:00Z");
const inMs = (ms: number) => new Date(now.getTime() + ms);
const H = 3_600_000;
const confirmed = (startsAt: Date) => ({ status: "CONFIRMED" as const, startsAt });
const pending = (startsAt: Date) => ({ status: "PENDING" as const, startsAt });

describe("48-hour boundary (AC1)", () => {
  it("exactly 48h before the start is refundable", () => {
    expect(isRefundable(inMs(REFUND_WINDOW_MS), now)).toBe(true);
    expect(cancelOutcome(confirmed(inMs(48 * H)), "CLIENT", now)).toEqual({ status: "CANCELLED", depositStatus: "REFUNDED" });
  });

  it("one millisecond less than 48h forfeits the deposit", () => {
    expect(isRefundable(inMs(REFUND_WINDOW_MS - 1), now)).toBe(false);
    expect(cancelOutcome(confirmed(inMs(48 * H - 1)), "CLIENT", now)).toEqual({ status: "CANCELLED", depositStatus: "FORFEITED" });
  });

  it("one millisecond more than 48h is refundable", () => {
    expect(cancelOutcome(confirmed(inMs(48 * H + 1)), "CLIENT", now)).toEqual({ status: "CANCELLED", depositStatus: "REFUNDED" });
  });

  it("well inside the window (2h before) forfeits; a week before refunds", () => {
    expect(cancelOutcome(confirmed(inMs(2 * H)), "CLIENT", now)).toMatchObject({ depositStatus: "FORFEITED" });
    expect(cancelOutcome(confirmed(inMs(7 * 24 * H)), "CLIENT", now)).toMatchObject({ depositStatus: "REFUNDED" });
  });
});

describe("client cancels (AC2, AC3)", () => {
  it("a pending request is always refunded: far ahead, within 48h, and even after its start", () => {
    for (const startsAt of [inMs(7 * 24 * H), inMs(1 * H), inMs(-1 * H)]) {
      expect(cancelOutcome(pending(startsAt), "CLIENT", now)).toEqual({ status: "CANCELLED", depositStatus: "REFUNDED" });
    }
  });

  it("a confirmed session that has started (or starts now) cannot be cancelled", () => {
    expect(cancelOutcome(confirmed(now), "CLIENT", now)).toBe("started");
    expect(cancelOutcome(confirmed(inMs(-H)), "CLIENT", now)).toBe("started");
  });

  it.each(["DECLINED", "CANCELLED", "COMPLETED"] as const)("a %s booking cannot be cancelled", (status) => {
    expect(cancelOutcome({ status, startsAt: inMs(7 * 24 * H) }, "CLIENT", now)).toBe("not-allowed");
    expect(cancelOutcome({ status, startsAt: inMs(7 * 24 * H) }, "PHOTOGRAPHER", now)).toBe("not-allowed");
  });
});

describe("photographer cancels (AC4)", () => {
  it("a confirmed session is always refunded in full, even within 48h", () => {
    expect(cancelOutcome(confirmed(inMs(2 * H)), "PHOTOGRAPHER", now)).toEqual({ status: "CANCELLED", depositStatus: "REFUNDED" });
    expect(cancelOutcome(confirmed(inMs(7 * 24 * H)), "PHOTOGRAPHER", now)).toEqual({ status: "CANCELLED", depositStatus: "REFUNDED" });
  });

  it("a pending request is declined, not cancelled; a started session cannot be cancelled", () => {
    expect(cancelOutcome(pending(inMs(7 * 24 * H)), "PHOTOGRAPHER", now)).toBe("not-allowed");
    expect(cancelOutcome(confirmed(inMs(-H)), "PHOTOGRAPHER", now)).toBe("started");
  });
});
