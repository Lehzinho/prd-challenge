// TIME-1: one fixed timezone, America/Sao_Paulo, treated as UTC−03:00 (no DST since 2019).
// Instants are stored in UTC; dates, weekdays and minutes of day are São Paulo local values.

export const SP_OFFSET_MINUTES = -180;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** São Paulo calendar date, `YYYY-MM-DD`. */
export type LocalDate = string;

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** São Paulo date of an instant. */
export function localDateOf(instant: Date): LocalDate {
  return new Date(instant.getTime() + SP_OFFSET_MINUTES * MINUTE_MS).toISOString().slice(0, 10);
}

/** UTC instant of a São Paulo date + minute of day. */
export function toInstant(date: LocalDate, minuteOfDay: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) + (minuteOfDay - SP_OFFSET_MINUTES) * MINUTE_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: LocalDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** `09:00`, São Paulo time. */
export function formatTime(instant: Date): string {
  return new Date(instant.getTime() + SP_OFFSET_MINUTES * MINUTE_MS).toISOString().slice(11, 16);
}

/** `Mon 30 Nov`. */
export function formatDate(date: LocalDate): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
}

/** `Nov 2026` for a São Paulo local date (convert instants with localDateOf first). */
export function formatMonthYear(date: LocalDate): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** `09:00` from a minute of day (0–1440). */
export function formatMinute(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60);
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// A @db.Date column round-trips as UTC midnight.
export function localDateToDb(date: LocalDate): Date {
  return new Date(`${date}T00:00:00Z`);
}
export function dbToLocalDate(value: Date): LocalDate {
  return value.toISOString().slice(0, 10);
}
