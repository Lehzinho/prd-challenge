import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addDays, localDateOf, localDateToDb } from "../src/lib/time";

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
  console.log(`Seed done: ${users.length} demo users, ${Object.keys(photographers).length} photographer profiles`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
