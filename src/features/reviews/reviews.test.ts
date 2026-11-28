import { describe, expect, it } from "vitest";
import { reviewSchema } from "./schema";
import { firstName, ratingSummary, reviewRefusal } from "./rules";
import { can } from "@/lib/permissions";

// Spec 09 AC1–AC3 (R1, BR14, A27, A30).
const now = new Date("2026-12-10T12:00:00Z");
const ended = new Date("2026-12-09T12:00:00Z");
const future = new Date("2026-12-11T12:00:00Z");

describe("review schema (AC1)", () => {
  const ok = { bookingId: "b1", rating: "4", text: "  Great session  " };
  it("accepts 1–5 and trims the text; empty text becomes none", () => {
    expect(reviewSchema.parse(ok)).toEqual({ bookingId: "b1", rating: 4, text: "Great session" });
    expect(reviewSchema.parse({ ...ok, text: "   " }).text).toBeNull();
    expect(reviewSchema.parse({ ...ok, rating: "1" }).rating).toBe(1);
    expect(reviewSchema.parse({ ...ok, rating: "5" }).rating).toBe(5);
  });
  it("rejects missing, 0, 6 and half stars; text over 500", () => {
    for (const rating of [undefined, "0", "6", "4.5", "abc"]) {
      expect(reviewSchema.safeParse({ ...ok, rating }).success).toBe(false);
    }
    expect(reviewSchema.safeParse({ ...ok, text: "a".repeat(501) }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...ok, text: "a".repeat(500) }).success).toBe(true);
  });
});

describe("who can review and when (AC2, BR14)", () => {
  it("only the booking's client", () => {
    expect(can.reviewBooking({ id: "c1", role: "CLIENT" }, { clientId: "c1" })).toBe(true);
    expect(can.reviewBooking({ id: "c2", role: "CLIENT" }, { clientId: "c1" })).toBe(false);
    expect(can.reviewBooking({ id: "c1", role: "PHOTOGRAPHER" }, { clientId: "c1" })).toBe(false);
  });

  it("only once the session is Completed (confirmed and ended), and only once", () => {
    expect(reviewRefusal({ status: "CONFIRMED", endsAt: ended, hasReview: false }, now)).toBeNull();
    expect(reviewRefusal({ status: "CONFIRMED", endsAt: future, hasReview: false }, now)).toBe("not-completed");
    expect(reviewRefusal({ status: "CONFIRMED", endsAt: ended, hasReview: true }, now)).toBe("already-reviewed");
    for (const status of ["PENDING", "DECLINED", "CANCELLED"] as const) {
      expect(reviewRefusal({ status, endsAt: ended, hasReview: false }, now)).toBe("not-completed");
    }
  });
});

describe("public summary (AC3, A30)", () => {
  it("average with one decimal and count; none when empty", () => {
    expect(ratingSummary([])).toEqual({ average: null, count: 0 });
    expect(ratingSummary([5, 4])).toEqual({ average: 4.5, count: 2 });
    expect(ratingSummary([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
  });
  it("first name only", () => {
    expect(firstName("Carla Mendes")).toBe("Carla");
    expect(firstName("  Diego   Rocha Silva ")).toBe("Diego");
    expect(firstName("Ana")).toBe("Ana");
  });
});
