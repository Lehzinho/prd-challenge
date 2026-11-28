import { describe, expect, it } from "vitest";
import { respondTransition } from "./transitions";

// Spec 04 AC1–AC3 (TRD §4 transitions, Q-EXP, L6).
const now = new Date("2026-12-01T12:00:00Z");
const future = new Date("2026-12-02T12:00:00Z");
const past = new Date("2026-12-01T11:00:00Z");
const pending = { status: "PENDING" as const, startsAt: future };

describe("respondTransition", () => {
  it("accept: PENDING → CONFIRMED, deposit stays PAID", () => {
    expect(respondTransition(pending, "accept", now)).toEqual({ status: "CONFIRMED", depositStatus: "PAID" });
  });

  it("decline: PENDING → DECLINED, deposit REFUNDED in full", () => {
    expect(respondTransition(pending, "decline", now)).toEqual({ status: "DECLINED", depositStatus: "REFUNDED" });
  });

  it("accept is refused once the session has started (or starts right now); decline still allowed", () => {
    expect(respondTransition({ ...pending, startsAt: past }, "accept", now)).toBe("started");
    expect(respondTransition({ ...pending, startsAt: now }, "accept", now)).toBe("started");
    expect(respondTransition({ ...pending, startsAt: past }, "decline", now)).toEqual({
      status: "DECLINED",
      depositStatus: "REFUNDED",
    });
  });

  it.each(["CONFIRMED", "DECLINED", "CANCELLED", "COMPLETED"] as const)("a %s booking cannot be answered", (status) => {
    expect(respondTransition({ status, startsAt: future }, "accept", now)).toBe("not-pending");
    expect(respondTransition({ status, startsAt: future }, "decline", now)).toBe("not-pending");
  });
});
