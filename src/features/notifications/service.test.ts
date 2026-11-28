import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = { booking: { findUnique: vi.fn() }, outboxMessage: { createMany: vi.fn(), findMany: vi.fn() } };
vi.mock("@/lib/db", () => ({ db }));
const { notifyBookingEvent, listMyMessages } = await import("./service");

beforeEach(() => vi.clearAllMocks());

const row = {
  id: "b1", startsAt: new Date(), endsAt: new Date(), location: "x", clientPhone: "+5511900000000",
  shareToken: "t", status: "PENDING", depositCents: 1, depositStatus: "PAID", cancelledBy: null, createdAt: new Date(),
  client: { id: "c", name: "C", email: "c@x" }, photographer: { id: "p", name: "P", email: "p@x" },
};

describe("notifyBookingEvent (spec 08 AC4, N2)", () => {
  it("never throws when writing the outbox fails; the error is logged", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    db.booking.findUnique.mockResolvedValue(row);
    db.outboxMessage.createMany.mockRejectedValue(new Error("outbox table locked"));
    await expect(notifyBookingEvent("b1", "REQUESTED")).resolves.toBeUndefined();
    expect(db.outboxMessage.createMany).toHaveBeenCalled(); // the write itself was attempted and failed
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("never throws when loading the booking fails either", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    db.booking.findUnique.mockRejectedValue(new Error("db down"));
    await expect(notifyBookingEvent("b1", "ACCEPTED")).resolves.toBeUndefined();
    spy.mockRestore();
  });
});

describe("listMyMessages (spec 08 AC6, N5)", () => {
  it("only messages addressed to the user", async () => {
    db.outboxMessage.findMany.mockResolvedValue([]);
    await listMyMessages({ id: "carla", email: "carla@demo.test", name: "Carla", role: "CLIENT" });
    expect(db.outboxMessage.findMany.mock.calls[0][0].where).toEqual({ recipientId: "carla" });
  });
});
