// Spec 06: pure helpers for the photographer dashboard and the derived "Completed" status.
import type { BookingStatus } from "@prisma/client";
import { addDays, localDateOf, weekdayOf, type LocalDate } from "@/lib/time";

/** L3 / A27: a confirmed session whose end has passed is shown as COMPLETED. Nothing is stored. */
export function displayStatus(status: BookingStatus, endsAt: Date, now: Date): BookingStatus {
  return status === "CONFIRMED" && endsAt.getTime() <= now.getTime() ? "COMPLETED" : status;
}

type Row = { status: BookingStatus; startsAt: Date; endsAt: Date };

export const HISTORY_LIMIT = 100; // A26

/**
 * Upcoming: CONFIRMED, not ended, soonest first (D1).
 * History: ended confirmed + DECLINED + CANCELLED, newest first (D3, C6). PENDING is in Requests (spec 04).
 */
export function partitionDashboard<T extends Row>(rows: T[], now: Date) {
  const t = now.getTime();
  const upcoming = rows
    .filter((r) => r.status === "CONFIRMED" && r.endsAt.getTime() > t)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const history = rows
    .filter((r) => r.status === "DECLINED" || r.status === "CANCELLED" || (r.status === "CONFIRMED" && r.endsAt.getTime() <= t))
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
    .slice(0, HISTORY_LIMIT);
  return { upcoming, history };
}

/** Month grid, Sunday first (A26). Each week is 7 cells; cells outside the month are null. */
export function monthGrid(month: string): (LocalDate | null)[][] {
  const first = `${month}-01`;
  const weeks: (LocalDate | null)[][] = [];
  let week: (LocalDate | null)[] = Array(weekdayOf(first)).fill(null);
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) weeks.push([...week, ...Array(7 - week.length).fill(null)]);
  return weeks;
}

/** PENDING and CONFIRMED sessions of a month, grouped by São Paulo date (C6: no declined/cancelled). */
export function calendarDays<T extends Row>(rows: T[], month: string): Map<LocalDate, T[]> {
  const byDay = new Map<LocalDate, T[]>();
  for (const r of rows) {
    if (r.status !== "PENDING" && r.status !== "CONFIRMED") continue;
    const day = localDateOf(r.startsAt);
    if (!day.startsWith(month)) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), r]);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return byDay;
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value < "9000";
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}
