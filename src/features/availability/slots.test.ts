import { describe, expect, it } from "vitest";
import { computeSlots, overlaps, type WeeklyWindow } from "./slots";
import { formatTime, toInstant } from "@/lib/time";

// Spec 02 AC4 (BR3, BR4). 2026-11-30 is a Monday (weekday 1).
const MON = "2026-11-30";
const mon9to12: WeeklyWindow = { weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 };
const longAgo = new Date("2026-01-01T00:00:00Z");

function times(opts: Partial<Parameters<typeof computeSlots>[0]> = {}) {
  const [day] = computeSlots({
    windows: [mon9to12],
    blockedDates: [],
    busy: [],
    lengthMinutes: 60,
    from: MON,
    days: 1,
    now: longAgo,
    ...opts,
  });
  return day.slots.map((s) => formatTime(s.startsAt));
}

describe("computeSlots (spec 02 AC4)", () => {
  it("starts on whole hours inside the window", () => {
    expect(times()).toEqual(["09:00", "10:00", "11:00"]);
  });

  it("a session must fit fully inside the window, so longer lengths give fewer starts", () => {
    expect(times({ lengthMinutes: 120 })).toEqual(["09:00", "10:00"]);
    expect(times({ lengthMinutes: 180 })).toEqual(["09:00"]);
    expect(times({ lengthMinutes: 240 })).toEqual([]);
  });

  it("does not join two windows into one longer session", () => {
    const afternoon = { weekday: 1, startMinute: 12 * 60, endMinute: 14 * 60 };
    expect(times({ windows: [mon9to12, afternoon], lengthMinutes: 180 })).toEqual(["09:00"]);
  });

  it("skips blocked dates and days with no window", () => {
    expect(times({ blockedDates: [MON] })).toEqual([]);
    expect(times({ from: "2026-12-01" })).toEqual([]); // Tuesday
  });

  it("only offers future starts; a start equal to now is gone", () => {
    expect(times({ now: toInstant(MON, 10 * 60) })).toEqual(["11:00"]);
  });

  it("skips starts that overlap a busy interval, but touching is fine", () => {
    const busy = [{ startsAt: toInstant(MON, 10 * 60), endsAt: toInstant(MON, 11 * 60) }];
    expect(times({ busy })).toEqual(["09:00", "11:00"]);
    expect(times({ busy, lengthMinutes: 120 })).toEqual([]);
  });

  it("returns one entry per day, in order, even when empty", () => {
    const days = computeSlots({ windows: [mon9to12], blockedDates: [], busy: [], lengthMinutes: 60, from: MON, days: 7, now: longAgo });
    expect(days.map((d) => d.date)).toEqual([
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
    ]);
  });

  it("overlap is half-open", () => {
    expect(overlaps({ start: 9, end: 12 }, { start: 12, end: 14 })).toBe(false);
    expect(overlaps({ start: 9, end: 12 }, { start: 11, end: 14 })).toBe(true);
  });
});
