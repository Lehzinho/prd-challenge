import { describe, expect, it } from "vitest";
import { calendarDays, displayStatus, isMonth, monthGrid, partitionDashboard, shiftMonth } from "./dashboard";
import { toInstant } from "@/lib/time";

// Spec 06 AC1–AC4.
const now = toInstant("2026-12-10", 12 * 60); // 10 Dec, 12:00 São Paulo
const at = (date: string, hour: number, hours = 1) => ({
  startsAt: toInstant(date, hour * 60),
  endsAt: toInstant(date, (hour + hours) * 60),
});
const b = (id: string, status: "PENDING" | "CONFIRMED" | "DECLINED" | "CANCELLED", date: string, hour: number) => ({
  id,
  status,
  ...at(date, hour),
});

describe("displayStatus (AC4, L3)", () => {
  it("a confirmed session whose end has passed is Completed", () => {
    expect(displayStatus("CONFIRMED", toInstant("2026-12-10", 11 * 60), now)).toBe("COMPLETED");
    expect(displayStatus("CONFIRMED", now, now)).toBe("COMPLETED"); // ends exactly now
  });
  it("everything else keeps its status", () => {
    expect(displayStatus("CONFIRMED", toInstant("2026-12-10", 13 * 60), now)).toBe("CONFIRMED"); // in progress / future
    for (const s of ["PENDING", "DECLINED", "CANCELLED"] as const) {
      expect(displayStatus(s, toInstant("2026-12-01", 0), now)).toBe(s);
    }
  });
});

describe("partitionDashboard (AC1, AC2)", () => {
  const rows = [
    b("future-late", "CONFIRMED", "2026-12-20", 9),
    b("future-soon", "CONFIRMED", "2026-12-11", 9),
    b("in-progress", "CONFIRMED", "2026-12-10", 11.5), // 11:30–12:30, not ended
    b("ended", "CONFIRMED", "2026-12-09", 9),
    b("declined", "DECLINED", "2026-12-15", 9),
    b("cancelled", "CANCELLED", "2026-12-01", 9),
    b("pending", "PENDING", "2026-12-12", 9),
  ];

  it("upcoming: confirmed and not ended, soonest first", () => {
    expect(partitionDashboard(rows, now).upcoming.map((r) => r.id)).toEqual(["in-progress", "future-soon", "future-late"]);
  });

  it("history: ended confirmed + declined + cancelled, newest first; pending never", () => {
    expect(partitionDashboard(rows, now).history.map((r) => r.id)).toEqual(["declined", "ended", "cancelled"]);
  });

  it("history is capped at 100", () => {
    const many = Array.from({ length: 120 }, (_, i) => b(`c${i}`, "CANCELLED", "2026-11-01", 0));
    expect(partitionDashboard(many, now).history).toHaveLength(100);
  });
});

describe("calendar (AC3)", () => {
  it("December 2026 starts on a Tuesday: two empty cells, Sunday first, 5 weeks", () => {
    const grid = monthGrid("2026-12");
    expect(grid[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(grid).toHaveLength(5);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });

  it("February 2026 starts on a Sunday and has 28 days in exactly 4 weeks", () => {
    const grid = monthGrid("2026-02");
    expect(grid).toHaveLength(4);
    expect(grid[0][0]).toBe("2026-02-01");
  });

  it("shows only PENDING and CONFIRMED, on their São Paulo date, sorted by time", () => {
    const rows = [
      b("late", "CONFIRMED", "2026-12-12", 15),
      b("early", "PENDING", "2026-12-12", 9),
      b("declined", "DECLINED", "2026-12-12", 11),
      b("cancelled", "CANCELLED", "2026-12-13", 9),
      b("other-month", "CONFIRMED", "2027-01-02", 9),
      // 22:00 São Paulo on 31 Dec is 01:00 UTC on 1 Jan: still a December day.
      b("new-year-eve", "CONFIRMED", "2026-12-31", 22),
    ];
    const days = calendarDays(rows, "2026-12");
    expect(days.get("2026-12-12")?.map((r) => r.id)).toEqual(["early", "late"]);
    expect(days.has("2026-12-13")).toBe(false);
    expect(days.get("2026-12-31")?.map((r) => r.id)).toEqual(["new-year-eve"]);
    expect([...days.keys()].every((d) => d.startsWith("2026-12"))).toBe(true);
  });

  it("23:00 São Paulo on 30 Nov (02:00 UTC on 1 Dec) stays in November", () => {
    const late = b("late-nov", "CONFIRMED", "2026-11-30", 23);
    expect(calendarDays([late], "2026-12").size).toBe(0);
    expect(calendarDays([late], "2026-11").get("2026-11-30")?.map((r) => r.id)).toEqual(["late-nov"]);
  });

  it("August 2026 starts on a Saturday and needs six weeks", () => {
    const grid = monthGrid("2026-08");
    expect(grid).toHaveLength(6);
    expect(grid[0][6]).toBe("2026-08-01");
    expect(grid[5][1]).toBe("2026-08-31");
  });

  it("isMonth accepts only YYYY-MM", () => {
    expect(isMonth("2026-12")).toBe(true);
    for (const bad of ["2026-13", "2026-1", "2026-00", "abc", "9999-01", undefined]) expect(isMonth(bad)).toBe(false);
  });

  it("month navigation crosses years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
