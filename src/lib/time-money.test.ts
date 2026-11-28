import { describe, expect, it } from "vitest";
import { addDays, formatMonthYear, formatTime, isLocalDate, localDateOf, toInstant, weekdayOf } from "./time";
import { formatBRL, parseReaisToCents } from "./money";

// Spec 02 AC8 (TIME-1, P6).
describe("São Paulo time (fixed UTC−03:00)", () => {
  it("09:00 in São Paulo is 12:00 UTC", () => {
    expect(toInstant("2026-11-30", 9 * 60).toISOString()).toBe("2026-11-30T12:00:00.000Z");
    expect(formatTime(new Date("2026-11-30T12:00:00Z"))).toBe("09:00");
  });

  it("02:00 UTC is still the previous day in São Paulo", () => {
    expect(localDateOf(new Date("2026-12-01T02:00:00Z"))).toBe("2026-11-30");
  });

  it("weekday and day arithmetic", () => {
    expect(weekdayOf("2026-11-30")).toBe(1);
    expect(addDays("2026-11-30", 2)).toBe("2026-12-02");
  });

  it("month/year uses the São Paulo date: 22:00 on 30 Nov (01:00 UTC on 1 Dec) is still Nov", () => {
    expect(formatMonthYear(localDateOf(new Date("2026-12-01T01:00:00Z")))).toBe("Nov 2026");
    expect(formatMonthYear(localDateOf(new Date("2026-12-01T03:00:00Z")))).toBe("Dec 2026");
  });

  it("validates YYYY-MM-DD dates", () => {
    expect(isLocalDate("2026-02-28")).toBe(true);
    expect(isLocalDate("2026-02-30")).toBe(false);
    expect(isLocalDate("30/11/2026")).toBe(false);
  });
});

describe("BRL money", () => {
  it("formats cents as R$", () => {
    expect(formatBRL(25000).replace(/\s/g, " ")).toBe("R$ 250,00");
    expect(formatBRL(123450).replace(/\s/g, " ")).toBe("R$ 1.234,50");
  });

  it("parses comma or dot decimals into cents", () => {
    expect(parseReaisToCents("250")).toBe(25000);
    expect(parseReaisToCents("250,5")).toBe(25050);
    expect(parseReaisToCents("250.50")).toBe(25050);
    expect(parseReaisToCents("0,1")).toBe(10);
  });

  it("rejects text, negatives and thousand separators", () => {
    expect(parseReaisToCents("abc")).toBeNull();
    expect(parseReaisToCents("-5")).toBeNull();
    expect(parseReaisToCents("1.000,00")).toBeNull();
    expect(parseReaisToCents("")).toBeNull();
  });
});
