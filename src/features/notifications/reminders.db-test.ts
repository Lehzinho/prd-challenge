// Spec 08 AC3 on the real DB: the reminder run writes 2 emails + 1 SMS for a due booking, and a second
// run writes nothing (dedupeKey unique). Uses a far-future booking and a "now" 12h before it.
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { runReminders } from "./outbox";

if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");
const prisma = new PrismaClient();
const created: string[] = [];

afterAll(async () => {
  await prisma.booking.deleteMany({ where: { id: { in: created } } }); // outbox rows cascade
  await prisma.$disconnect();
});

describe("runReminders", () => {
  it("writes the reminders once, even when run twice", async () => {
    const id = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
    const [ana, carla] = await Promise.all([id("ana@demo.test"), id("carla@demo.test")]);
    const startsAt = new Date(Date.UTC(2035, 2, 5, 13) + Math.floor(Math.random() * 500) * 7 * 86_400_000);
    const b = await prisma.booking.create({
      data: {
        clientId: carla, photographerId: ana, startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000),
        location: "E2E test location", note: "reminder db test", clientPhone: "+5511900000000",
        status: "CONFIRMED", hourlyRateCents: 25000, totalCents: 25000, depositCents: 7500, depositStatus: "PAID",
        paymentRef: "dbtest", shareToken: `rem-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      },
      select: { id: true },
    });
    created.push(b.id);
    const now = new Date(startsAt.getTime() - 12 * 3_600_000);

    const first = await runReminders(prisma, now);
    expect(first.written).toBeGreaterThanOrEqual(3);
    const rows = await prisma.outboxMessage.findMany({ where: { bookingId: b.id }, select: { channel: true, to: true, recipientId: true } });
    expect(rows).toHaveLength(3);
    expect(rows.filter((r) => r.channel === "SMS")).toEqual([{ channel: "SMS", to: "+5511900000000", recipientId: carla }]);

    const second = await runReminders(prisma, now);
    expect(second.written).toBe(0);
    expect(await prisma.outboxMessage.count({ where: { bookingId: b.id } })).toBe(3);
  });
});
