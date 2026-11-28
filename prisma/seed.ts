import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { addDays, localDateOf, localDateToDb, toInstant, weekdayOf } from "../src/lib/time";
import { priceFor } from "../src/features/bookings/pricing";

const prisma = new PrismaClient();

// Demo data for reviewers (ASSUMPTIONS A12, R2). Documented in the README.
// Idempotent: users and profiles are upserted; windows and blocked dates are only created if none exist.
const users = [
  { email: "ana@demo.test", name: "Ana Souza", role: "PHOTOGRAPHER" as const },
  { email: "bruno@demo.test", name: "Bruno Lima", role: "PHOTOGRAPHER" as const },
  { email: "carla@demo.test", name: "Carla Mendes", role: "CLIENT" as const },
  { email: "diego@demo.test", name: "Diego Rocha", role: "CLIENT" as const },
];

const h = (hour: number) => hour * 60;
const weekdays = (days: number[], start: number, end: number) =>
  days.map((weekday) => ({ weekday, startMinute: h(start), endMinute: h(end) }));

const photographers: Record<string, {
  profile: { bio: string; city: string; hourlyRateCents: number; sessionLengths: number[] };
  windows: { weekday: number; startMinute: number; endMinute: number }[];
  blockedInDays?: number;
}> = {
  "ana@demo.test": {
    profile: {
      bio: "Portrait and family photographer. Natural light, parks and homes around São Paulo.",
      city: "São Paulo",
      hourlyRateCents: 25000,
      sessionLengths: [60, 120, 240],
    },
    windows: [...weekdays([1, 2, 3, 4, 5], 9, 12), ...weekdays([1, 2, 3, 4, 5], 14, 18), ...weekdays([6], 9, 13)],
    blockedInDays: 3, // shows a blocked day on the first page of slots
  },
  "bruno@demo.test": {
    profile: {
      bio: "Events and small-business shoots in Rio. Happy to travel within the city.",
      city: "Rio de Janeiro",
      hourlyRateCents: 18000,
      sessionLengths: [60, 120],
    },
    windows: weekdays([2, 3, 4, 5, 6], 10, 18),
  },
};

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);
  const today = localDateOf(new Date());

  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
      select: { id: true },
    });

    const p = photographers[u.email];
    if (!p) continue;
    await prisma.photographerProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, ...p.profile },
    });
    if ((await prisma.availabilityRule.count({ where: { photographerId: user.id } })) === 0) {
      await prisma.availabilityRule.createMany({ data: p.windows.map((w) => ({ ...w, photographerId: user.id })) });
    }
    if (p.blockedInDays !== undefined && (await prisma.blockedDate.count({ where: { photographerId: user.id } })) === 0) {
      await prisma.blockedDate.create({
        data: { photographerId: user.id, date: localDateToDb(addDays(today, p.blockedInDays)) },
      });
    }
  }
  await seedBookings(today);
  console.log(`Seed done: ${users.length} demo users, ${Object.keys(photographers).length} photographer profiles`);
}

// Demo requests so the photographer side has something to answer (R2). Only if there are no bookings yet.
// Dates are relative to the seed run and avoid Ana's demo blocked date (today + 3).
async function seedBookings(today: string) {
  if ((await prisma.booking.count()) > 0) return;
  const id = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;
  const nextWeekday = (weekday: number, minDays: number) => {
    let d = addDays(today, minDays);
    while (weekdayOf(d) !== weekday) d = addDays(d, 1);
    return d;
  };
  const demo = [
    { client: "carla@demo.test", photographer: "ana@demo.test", rate: 25000, date: nextWeekday(3, 5), hour: 10, length: 60,
      location: "Parque Ibirapuera, Portão 3, São Paulo", note: "Family portrait, 4 people (2 adults, 2 kids)." },
    { client: "diego@demo.test", photographer: "bruno@demo.test", rate: 18000, date: nextWeekday(4, 5), hour: 11, length: 120,
      location: "Rua Visconde de Pirajá 100, Ipanema, Rio de Janeiro", note: "Small café launch event, about 30 guests." },
  ];
  for (const b of demo) {
    const startsAt = toInstant(b.date, b.hour * 60);
    await prisma.booking.create({
      data: {
        clientId: await id(b.client),
        photographerId: await id(b.photographer),
        startsAt,
        endsAt: new Date(startsAt.getTime() + b.length * 60_000),
        location: b.location,
        note: b.note,
        clientPhone: "+5511987654321",
        status: "PENDING",
        ...priceFor(b.rate, b.length),
        depositStatus: "PAID",
        paymentRef: "seed",
        shareToken: randomBytes(24).toString("base64url"),
      },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
