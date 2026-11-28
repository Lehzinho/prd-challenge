import "server-only";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import { addDays, dbToLocalDate, localDateOf, localDateToDb, toInstant, type LocalDate } from "@/lib/time";
import { computeSlots } from "@/features/availability/slots";
import { getBusyIntervals } from "@/features/bookings/service";
import type { ProfileInput } from "./schema";
import { newIcsToken } from "@/features/calendar/service";

// BR9: listed only with a complete profile, at least one session length and one weekly window.
// Profile fields are all required by the schema, so "profile exists" = all fields filled.
const listable = {
  role: "PHOTOGRAPHER" as const,
  profile: { is: { sessionLengths: { isEmpty: false } } },
  availabilityRules: { some: {} },
};

// ---- Photographer's own profile (spec 02) ----

export async function getOwnProfile(user: CurrentUser) {
  if (!can.usePhotographerArea(user)) throw new ForbiddenError();
  const row = await db.user.findUnique({
    where: { id: user.id },
    select: {
      name: true,
      profile: { select: { bio: true, city: true, hourlyRateCents: true, sessionLengths: true } },
      _count: { select: { availabilityRules: true } },
    },
  });
  if (!row) throw new ForbiddenError();
  const listed = !!row.profile && row.profile.sessionLengths.length > 0 && row._count.availabilityRules > 0;
  return { name: row.name, profile: row.profile, listed };
}

export async function saveProfile(user: CurrentUser, input: ProfileInput) {
  if (!can.editSchedule(user, user.id)) throw new ForbiddenError();
  const data = {
    bio: input.bio,
    city: input.city,
    hourlyRateCents: input.hourlyRate,
    sessionLengths: input.sessionLengths,
  };
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: input.name }, select: { id: true } }),
    db.photographerProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, icsToken: newIcsToken(), ...data }, // spec 10
      update: data,
      select: { id: true },
    }),
  ]);
}

// ---- Public (ASSUMPTIONS AUTH-PUB: explicit select, never email) ----

export async function listPhotographers(city?: string) {
  return db.user.findMany({
    where: {
      ...listable,
      profile: {
        is: {
          sessionLengths: { isEmpty: false },
          ...(city ? { city } : {}), // A18: exact match; options come from listCities()
        },
      },
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      profile: { select: { city: true, hourlyRateCents: true, sessionLengths: true } },
    },
  });
}

export async function listCities() {
  const rows = await db.photographerProfile.findMany({
    where: { user: listable },
    distinct: ["city"],
    orderBy: { city: "asc" },
    select: { city: true },
  });
  return rows.map((r) => r.city);
}

export const SLOT_DAYS = 7; // A16

/** Public profile with free slots for one length over SLOT_DAYS from `from`. Null if not listed. */
export async function getPublicProfile(id: string, opts: { length?: number; from?: LocalDate; now?: Date }) {
  const now = opts.now ?? new Date();
  const today = localDateOf(now);
  const from = opts.from && opts.from > today ? opts.from : today;

  const row = await db.user.findFirst({
    where: { id, ...listable },
    select: {
      id: true,
      name: true,
      profile: { select: { bio: true, city: true, hourlyRateCents: true, sessionLengths: true } },
      // BR11: only what the slot calculation needs, nothing about other bookings or clients.
      availabilityRules: { select: { weekday: true, startMinute: true, endMinute: true } },
      blockedDates: { where: { date: { gte: localDateToDb(from) } }, select: { date: true } },
    },
  });
  if (!row?.profile) return null;

  const lengths = row.profile.sessionLengths;
  const length = opts.length && lengths.includes(opts.length) ? opts.length : Math.min(...lengths);
  const days = computeSlots({
    windows: row.availabilityRules,
    blockedDates: row.blockedDates.map((b) => dbToLocalDate(b.date)),
    // BR2/BR11: PENDING + CONFIRMED bookings, start and end only.
    busy: await getBusyIntervals(row.id, toInstant(from, 0), toInstant(addDays(from, SLOT_DAYS), 0)),
    lengthMinutes: length,
    from,
    days: SLOT_DAYS,
    now,
  });

  return {
    id: row.id,
    name: row.name,
    profile: row.profile,
    length,
    from,
    today,
    days: days.map((d) => ({ date: d.date, slots: d.slots.map((s) => s.startsAt) })),
  };
}
