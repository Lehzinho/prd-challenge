// Spec 09 on the real DB: the constraints behind "exactly once" and "1 to 5 stars".
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");
const prisma = new PrismaClient();
const created: string[] = [];

afterAll(async () => {
  await prisma.booking.deleteMany({ where: { id: { in: created } } });
  await prisma.$disconnect();
});

async function pastBooking() {
  const id = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
  const [ana, carla] = await Promise.all([id("ana@demo.test"), id("carla@demo.test")]);
  const startsAt = new Date(Date.UTC(2020, 0, 6, 13) + Math.floor(Math.random() * 1000) * 7 * 86_400_000);
  const b = await prisma.booking.create({
    data: {
      clientId: carla, photographerId: ana, startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000),
      location: "E2E test location", note: "review db test", clientPhone: "+5511900000000",
      status: "CONFIRMED", hourlyRateCents: 25000, totalCents: 25000, depositCents: 7500, depositStatus: "PAID",
      paymentRef: "dbtest", shareToken: `rev-${Math.random().toString(36).slice(2)}-${Date.now()}`,
    },
    select: { id: true },
  });
  created.push(b.id);
  return b.id;
}

describe("Review constraints", () => {
  it("a second review on the same booking is refused (unique bookingId)", async () => {
    const bookingId = await pastBooking();
    await prisma.review.create({ data: { bookingId, rating: 5 } });
    await expect(prisma.review.create({ data: { bookingId, rating: 4 } })).rejects.toMatchObject({ code: "P2002" });
    expect(await prisma.review.count({ where: { bookingId } })).toBe(1);
  });

  it.each([0, 6, -1])("rating %i is rejected by the DB CHECK", async (rating) => {
    const bookingId = await pastBooking();
    await expect(prisma.review.create({ data: { bookingId, rating } })).rejects.toThrow(/Review_rating_range|23514/);
  });

  it("deleting the booking deletes its review", async () => {
    const bookingId = await pastBooking();
    await prisma.review.create({ data: { bookingId, rating: 3 } });
    await prisma.booking.delete({ where: { id: bookingId } });
    expect(await prisma.review.count({ where: { bookingId } })).toBe(0);
  });
});
