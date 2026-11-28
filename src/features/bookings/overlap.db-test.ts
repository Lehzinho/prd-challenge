// Spec 03 AC2 (BR2, L7): the DB itself refuses double booking, even for simultaneous inserts.
// Needs the local Postgres with migrations applied and the seed. Run: npm run test:db
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");
const prisma = new PrismaClient();
const created: string[] = [];
let ana = "";
let bruno = "";
let carla = "";

// Far-future slots so the test never touches demo data.
const base = Date.UTC(2031, 0, 6, 13, 0) + Math.floor(Math.random() * 1000) * 7 * 24 * 3600_000;
const at = (hours: number) => new Date(base + hours * 3600_000);

function booking(photographerId: string, startH: number, endH: number) {
  return prisma.booking
    .create({
      data: {
        clientId: carla,
        photographerId,
        startsAt: at(startH),
        endsAt: at(endH),
        location: "db test",
        note: "db test",
        clientPhone: "+5511900000000",
        hourlyRateCents: 100,
        totalCents: 100,
        depositCents: 30,
        depositStatus: "PAID",
        paymentRef: "dbtest",
        shareToken: `dbtest-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      },
      select: { id: true },
    })
    .then((b) => {
      created.push(b.id);
      return b;
    });
}

beforeAll(async () => {
  const id = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
  [ana, bruno, carla] = await Promise.all([id("ana@demo.test"), id("bruno@demo.test"), id("carla@demo.test")]);
});

afterAll(async () => {
  await prisma.booking.deleteMany({ where: { id: { in: created } } });
  await prisma.$disconnect();
});

describe("Booking_no_overlap exclusion constraint", () => {
  it("two simultaneous overlapping requests: exactly one wins", async () => {
    const results = await Promise.allSettled([booking(ana, 0, 1), booking(ana, 0, 2)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(String(rejected.reason)).toMatch(/Booking_no_overlap|23P01/);
  });

  it("partial overlap is refused; touching and other photographers are fine", async () => {
    await booking(ana, 10, 12);
    await expect(booking(ana, 11, 13)).rejects.toThrow(/Booking_no_overlap|23P01/);
    await expect(booking(ana, 12, 13)).resolves.toBeDefined(); // starts when the other ends
    await expect(booking(bruno, 10, 12)).resolves.toBeDefined();
  });

  it.each(["DECLINED", "CANCELLED"] as const)("a %s booking frees its slot", async (status) => {
    const start = status === "DECLINED" ? 20 : 22;
    const first = await booking(ana, start, start + 1);
    await prisma.booking.update({ where: { id: first.id }, data: { status } });
    await expect(booking(ana, start, start + 1)).resolves.toBeDefined();
  });

  it("the constraint's WHERE uses exactly HOLDING_STATUSES", async () => {
    const { HOLDING_STATUSES } = await import("./status");
    const [row] = await prisma.$queryRaw<{ def: string }[]>`
      SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'Booking_no_overlap'`;
    const inWhere = [...row.def.matchAll(/'([A-Z_]+)'::"BookingStatus"/g)].map((m) => m[1]).sort();
    expect(inWhere).toEqual([...HOLDING_STATUSES].sort());
  });

  // Booking_valid_range (TRD §9): a zero or negative range would slip past the overlap check.
  it("end must be after start", async () => {
    await expect(booking(ana, 30, 30)).rejects.toThrow(/Booking_valid_range|23514/);
  });
});
