// Spec 03 rules 2 + 3 through the real service and a real transaction:
// two clients submit the same free slot at once → one PENDING booking, one "slot taken", one charge.
// Run it in a loop to check for deadlocks (seen once before the per-photographer advisory lock was added).
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");

const { db } = await import("@/lib/db");
const { createBooking, SlotTakenError } = await import("./service");
const { toInstant, addDays, weekdayOf } = await import("@/lib/time");

// A Monday far in the future (Ana works Mon 09–12), random week so reruns don't collide.
function randomFarMonday() {
  let d = addDays("2032-01-05", Math.floor(Math.random() * 2000) * 7);
  while (weekdayOf(d) !== 1) d = addDays(d, 1);
  return d;
}
const created: string[] = [];

afterAll(async () => {
  await db.booking.deleteMany({ where: { id: { in: created } } });
  await db.$disconnect();
});

describe("createBooking under concurrency", () => {
  it.each([1, 2, 3, 4, 5])("exactly one request wins and only the winner is charged (round %i)", async () => {
    const monday = randomFarMonday();
    const user = async (email: string) => db.user.findUniqueOrThrow({ where: { email }, select: { id: true, email: true, name: true, role: true } });
    const [ana, carla, diego] = await Promise.all([user("ana@demo.test"), user("carla@demo.test"), user("diego@demo.test")]);
    let charges = 0;
    // The delay keeps the first transaction open (row inserted, not committed) so both requests pass
    // the pre-check and the second one is stopped by the DB constraint, not by the pre-check.
    const gateway = {
      charge: async () => {
        await new Promise((r) => setTimeout(r, 400));
        return { ok: true as const, chargeId: `race_${++charges}` };
      },
    };
    const input = {
      photographerId: ana.id,
      startsAt: toInstant(monday, 10 * 60),
      lengthMinutes: 60 as const,
      location: "race test",
      note: "race test",
      clientPhone: "+5511900000000",
      cardNumber: "4242424242424242",
      cardExpiry: "12/99",
      cardCvc: "123",
    };

    const results = await Promise.allSettled([createBooking(carla, input, gateway), createBooking(diego, input, gateway)]);
    const won = results.filter((r): r is PromiseFulfilledResult<{ id: string }> => r.status === "fulfilled");
    won.forEach((r) => created.push(r.value.id));
    const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(SlotTakenError);
    expect(charges).toBe(1);
    const saved = await db.booking.findUniqueOrThrow({ where: { id: won[0].value.id }, select: { status: true, depositCents: true, paymentRef: true } });
    expect(saved).toEqual({ status: "PENDING", depositCents: 7500, paymentRef: "race_1" });
  });
});
