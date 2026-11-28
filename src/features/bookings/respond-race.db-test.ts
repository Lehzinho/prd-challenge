// Spec 04 BR8 / L10 on the real DB: accept and decline race on one PENDING request.
// Exactly one wins, the other gets "already answered", and the row ends in the winner's state.
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");

const { db } = await import("@/lib/db");
const { respondToBooking, BookingConflictError } = await import("./service");

const created: string[] = [];
afterAll(async () => {
  await db.booking.deleteMany({ where: { id: { in: created } } });
  await db.$disconnect();
});

describe("respondToBooking under concurrency", () => {
  it("accept vs decline from two tabs: one wins, the other is refused, no lost update", async () => {
    const find = (email: string) =>
      db.user.findUniqueOrThrow({ where: { email }, select: { id: true, email: true, name: true, role: true } });
    const [ana, carla] = await Promise.all([find("ana@demo.test"), find("carla@demo.test")]);
    const startsAt = new Date(Date.UTC(2033, 0, 3, 13) + Math.floor(Math.random() * 500) * 7 * 86_400_000);
    const b = await db.booking.create({
      data: {
        clientId: carla.id,
        photographerId: ana.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
        location: "respond race test",
        note: "respond race test",
        clientPhone: "+5511900000000",
        hourlyRateCents: 25000,
        totalCents: 25000,
        depositCents: 7500,
        depositStatus: "PAID",
        paymentRef: "race",
        shareToken: `race-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      },
      select: { id: true },
    });
    created.push(b.id);

    const results = await Promise.allSettled([respondToBooking(ana, b.id, "accept"), respondToBooking(ana, b.id, "decline")]);
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(BookingConflictError);

    const winner = (won[0] as PromiseFulfilledResult<{ status: string; depositStatus: string }>).value;
    const row = await db.booking.findUniqueOrThrow({ where: { id: b.id }, select: { status: true, depositStatus: true } });
    expect(row).toEqual(winner);
  });
});
