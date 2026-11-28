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
      create: { userId: user.id, icsToken: randomBytes(24).toString("base64url"), ...p.profile }, // spec 10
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
  await seedReviews();
  console.log(`Seed done: ${users.length} demo users, ${Object.keys(photographers).length} photographer profiles`);
}

// Demo bookings in every status so both sides have something to show (R2): requests to answer,
// a confirmed upcoming session, a completed one (past), a cancelled one and a declined one.
// Idempotent per row: each has a fixed key in paymentRef ("seed:<key>") and is created only once.
// Dates are relative to the seed run and avoid Ana's demo blocked date (today + 3).
async function seedBookings(today: string) {
  const id = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;
  const nextWeekday = (weekday: number, minDays: number) => {
    let d = addDays(today, minDays);
    while (weekdayOf(d) !== weekday) d = addDays(d, 1);
    return d;
  };
  type Demo = {
    key: string;
    client: string;
    photographer: string;
    rate: number;
    date: string;
    hour: number;
    length: number;
    location: string;
    note: string;
    status: "PENDING" | "CONFIRMED" | "DECLINED" | "CANCELLED";
    depositStatus: "PAID" | "REFUNDED" | "FORFEITED";
    cancelledBy?: "CLIENT" | "PHOTOGRAPHER";
    startsAt?: Date; // overrides date + hour
    createdAt?: Date;
  };
  // Spec 08 demo: a confirmed session ~20h from the seed run, booked 3 days earlier, so that
  // `npm run reminders` has something to send right after seeding.
  const in20h = new Date(Math.floor((Date.now() + 20 * 3_600_000) / 3_600_000) * 3_600_000);
  const demo: Demo[] = [
    { key: "carla-ana-pending", client: "carla@demo.test", photographer: "ana@demo.test", rate: 25000, date: nextWeekday(3, 5), hour: 10, length: 60,
      location: "Parque Ibirapuera, Portão 3, São Paulo", note: "Family portrait, 4 people (2 adults, 2 kids).", status: "PENDING", depositStatus: "PAID" },
    { key: "diego-bruno-pending", client: "diego@demo.test", photographer: "bruno@demo.test", rate: 18000, date: nextWeekday(4, 5), hour: 11, length: 120,
      location: "Rua Visconde de Pirajá 100, Ipanema, Rio de Janeiro", note: "Small café launch event, about 30 guests.", status: "PENDING", depositStatus: "PAID" },
    { key: "diego-ana-confirmed", client: "diego@demo.test", photographer: "ana@demo.test", rate: 25000, date: nextWeekday(5, 4), hour: 14, length: 120,
      location: "Av. Paulista 1578, São Paulo (MASP)", note: "Small-business headshots, 3 people.", status: "CONFIRMED", depositStatus: "PAID" },
    { key: "carla-ana-completed", client: "carla@demo.test", photographer: "ana@demo.test", rate: 25000, date: addDays(today, -6), hour: 10, length: 60,
      location: "Praça Pôr do Sol, São Paulo", note: "Couple portrait, 2 people.", status: "CONFIRMED", depositStatus: "PAID" },
    { key: "diego-ana-completed", client: "diego@demo.test", photographer: "ana@demo.test", rate: 25000, date: addDays(today, -9), hour: 14, length: 60,
      location: "Jardim Botânico, São Paulo", note: "Family portrait, 3 people. Left unreviewed for the review demo.", status: "CONFIRMED", depositStatus: "PAID" },
    { key: "carla-ana-cancelled", client: "carla@demo.test", photographer: "ana@demo.test", rate: 25000, date: addDays(today, -2), hour: 15, length: 60,
      location: "Vila Madalena, São Paulo", note: "Birthday, 6 people.", status: "CANCELLED", depositStatus: "FORFEITED", cancelledBy: "CLIENT" },
    // date/hour are unused placeholders here: startsAt overrides them.
    { key: "carla-bruno-tomorrow", client: "carla@demo.test", photographer: "bruno@demo.test", rate: 18000, date: today, hour: 0, length: 60,
      location: "Aterro do Flamengo, Rio de Janeiro", note: "Running club photos, 10 people.", status: "CONFIRMED", depositStatus: "PAID",
      startsAt: in20h, createdAt: new Date(in20h.getTime() - 3 * 24 * 3_600_000) },
    { key: "diego-ana-declined", client: "diego@demo.test", photographer: "ana@demo.test", rate: 25000, date: nextWeekday(2, 10), hour: 16, length: 60,
      location: "Santos, SP (beach)", note: "Engagement shoot, 2 people.", status: "DECLINED", depositStatus: "REFUNDED" },
  ];
  for (const b of demo) {
    const paymentRef = `seed:${b.key}`;
    if (await prisma.booking.findFirst({ where: { paymentRef }, select: { id: true } })) continue;
    const startsAt = b.startsAt ?? toInstant(b.date, b.hour * 60);
    try {
      await prisma.booking.create({
        data: {
          clientId: await id(b.client),
          photographerId: await id(b.photographer),
          startsAt,
          endsAt: new Date(startsAt.getTime() + b.length * 60_000),
          location: b.location,
          note: b.note,
          clientPhone: "+5511987654321",
          status: b.status,
          cancelledBy: b.cancelledBy,
          ...priceFor(b.rate, b.length),
          depositStatus: b.depositStatus,
          paymentRef,
          shareToken: randomBytes(24).toString("base64url"),
          ...(b.createdAt ? { createdAt: b.createdAt } : {}),
        },
      });
    } catch (e) {
      // That time is already held by another booking (e.g. one made while testing): keep the existing one.
      if (/Booking_no_overlap|23P01/.test(String(e))) continue;
      throw e;
    }
  }
}

// Spec 09 demo: Carla's completed session with Ana has a 5-star review. Upsert by bookingId (unique).
async function seedReviews() {
  const booking = await prisma.booking.findFirst({ where: { paymentRef: "seed:carla-ana-completed" }, select: { id: true } });
  if (!booking) return;
  await prisma.review.upsert({
    where: { bookingId: booking.id },
    update: {},
    create: { bookingId: booking.id, rating: 5, text: "Ana put us both at ease. Lovely natural-light couple photos at sunset." },
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
