// BR3 + BR4: which start times a client can pick. Pure, no DB.
import { addDays, localDateOf, toInstant, weekdayOf, type LocalDate } from "@/lib/time";

export type WeeklyWindow = { weekday: number; startMinute: number; endMinute: number };
export type Interval = { startsAt: Date; endsAt: Date };
export type DaySlots = { date: LocalDate; slots: Interval[] };

export const SLOT_STEP_MINUTES = 60; // TIME-4 / Q-T3: starts on a 60-minute grid
export const SESSION_LENGTHS = [60, 120, 180, 240] as const;

/** Half-open overlap: touching intervals (9–12, 12–14) do not overlap. */
export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/** BR3/BR4 for one requested start: true only if it is one of the computed free slots. */
export function isFreeSlot(input: {
  windows: WeeklyWindow[];
  blockedDates: LocalDate[];
  busy: Interval[];
  lengthMinutes: number;
  startsAt: Date;
  now: Date;
}): boolean {
  const [day] = computeSlots({ ...input, from: localDateOf(input.startsAt), days: 1 });
  return day.slots.some((s) => s.startsAt.getTime() === input.startsAt.getTime());
}

export function computeSlots(input: {
  windows: WeeklyWindow[];
  blockedDates: LocalDate[];
  busy: Interval[]; // PENDING + CONFIRMED bookings (spec 03); none before that
  lengthMinutes: number;
  from: LocalDate;
  days: number;
  now: Date;
}): DaySlots[] {
  const blocked = new Set(input.blockedDates);
  const busy = input.busy.map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() }));
  const result: DaySlots[] = [];

  for (let i = 0; i < input.days; i++) {
    const date = addDays(input.from, i);
    const slots: Interval[] = [];
    if (!blocked.has(date)) {
      const weekday = weekdayOf(date);
      const windows = input.windows
        .filter((w) => w.weekday === weekday)
        .sort((a, b) => a.startMinute - b.startMinute);
      for (const w of windows) {
        // Session must fit fully inside one window (BR4).
        for (let m = w.startMinute; m + input.lengthMinutes <= w.endMinute; m += SLOT_STEP_MINUTES) {
          const startsAt = toInstant(date, m);
          const endsAt = toInstant(date, m + input.lengthMinutes);
          if (startsAt.getTime() <= input.now.getTime()) continue; // future only, no notice limit (TIME-2)
          const candidate = { start: startsAt.getTime(), end: endsAt.getTime() };
          if (busy.some((b) => overlaps(candidate, b))) continue;
          slots.push({ startsAt, endsAt });
        }
      }
    }
    result.push({ date, slots });
  }
  return result;
}
