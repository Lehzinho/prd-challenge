import { describe, expect, it } from "vitest";
import { depositCents, priceFor, sessionTotalCents } from "./pricing";

// Spec 03 AC1 (BR5, P5, P6): total = rate × hours; deposit = 30%, integer cents, half up.
describe("deposit math", () => {
  it("total is the hourly rate times the hours", () => {
    expect(sessionTotalCents(25000, 60)).toBe(25000);
    expect(sessionTotalCents(18000, 120)).toBe(36000);
    expect(sessionTotalCents(25050, 240)).toBe(100200);
  });

  it("deposit is 30% of the total", () => {
    expect(depositCents(25000)).toBe(7500); // R$ 250,00 → R$ 75,00
    expect(depositCents(36000)).toBe(10800); // R$ 360,00 → R$ 108,00
    expect(depositCents(100200)).toBe(30060);
  });

  it("rounds half up to the cent, without float drift", () => {
    expect(depositCents(105)).toBe(32); // 31.5 → 32
    expect(depositCents(5)).toBe(2); // 1.5 → 2
    expect(depositCents(101)).toBe(30); // 30.3 → 30
    expect(depositCents(1)).toBe(0); // 0.3 → 0
    expect(depositCents(1_000_000 * 4)).toBe(1_200_000); // max rate × 4h stays exact
  });

  it("priceFor returns the snapshot stored on the booking (P7)", () => {
    expect(priceFor(25050, 180)).toEqual({ hourlyRateCents: 25050, totalCents: 75150, depositCents: 22545 });
  });
});
