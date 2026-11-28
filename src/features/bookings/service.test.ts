import { beforeEach, describe, expect, it, vi } from "vitest";
import { toInstant } from "@/lib/time";

vi.mock("server-only", () => ({}));
const tx = { booking: { create: vi.fn(), update: vi.fn() }, $executeRaw: vi.fn(async () => 1) };
const db = {
  user: { findFirst: vi.fn() },
  booking: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
vi.mock("@/lib/db", () => ({ db }));
const notifyBookingEvent = vi.fn(async () => {});
vi.mock("@/features/notifications/service", () => ({ notifyBookingEvent }));

const {
  createBooking,
  isOverlapViolation,
  NotBookableError,
  SlotTakenError,
  PaymentDeclinedError,
  respondToBooking,
  BookingConflictError,
  cancelBooking,
  getDashboard,
} = await import("./service");
const { ForbiddenError } = await import("@/lib/permissions");

const carla = { id: "carla", email: "carla@demo.test", name: "Carla", role: "CLIENT" as const };
const MON = "2026-11-30"; // Monday
const now = new Date("2026-11-01T12:00:00Z");
const ana = {
  id: "ana",
  name: "Ana",
  profile: { hourlyRateCents: 25000, sessionLengths: [60, 120] },
  availabilityRules: [{ weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 }],
  blockedDates: [],
};
const input = {
  photographerId: "ana",
  startsAt: toInstant(MON, 10 * 60),
  lengthMinutes: 60 as const,
  location: "Parque",
  note: "Family, 4 people",
  clientPhone: "+5511987654321",
  cardNumber: "4242424242424242",
  cardExpiry: "12/29",
  cardCvc: "123",
};
const okGateway = { charge: vi.fn(async () => ({ ok: true as const, chargeId: "ch_1" })) };

beforeEach(() => {
  vi.clearAllMocks();
  db.user.findFirst.mockResolvedValue(ana);
  db.booking.findMany.mockResolvedValue([]);
  tx.booking.create.mockResolvedValue({ id: "b1" });
});

describe("createBooking (spec 03)", () => {
  it("rule 1 + 3: creates a PENDING booking with the 30% deposit snapshot and charges exactly the deposit", async () => {
    await expect(createBooking(carla, input, okGateway, now)).resolves.toEqual({ id: "b1" });
    const { data } = tx.booking.create.mock.calls[0][0];
    expect(data).toMatchObject({
      status: "PENDING",
      depositStatus: "PAID",
      hourlyRateCents: 25000,
      totalCents: 25000,
      depositCents: 7500,
      clientId: "carla",
      photographerId: "ana",
    });
    expect(data.endsAt).toEqual(toInstant(MON, 11 * 60));
    expect(data).not.toHaveProperty("cardNumber"); // no card data stored
    expect(okGateway.charge).toHaveBeenCalledWith({ amountCents: 7500, cardNumber: "4242424242424242" });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1); // per-photographer lock taken before the insert
  });

  it("rule 2: a DB overlap violation becomes SlotTakenError and nothing is charged (AC3)", async () => {
    tx.booking.create.mockRejectedValue(
      new Error('conflicting key value violates exclusion constraint "Booking_no_overlap"'),
    );
    await expect(createBooking(carla, input, okGateway, now)).rejects.toBeInstanceOf(SlotTakenError);
    expect(okGateway.charge).not.toHaveBeenCalled();
  });

  it("rule 2: a start that overlaps an existing PENDING/CONFIRMED booking is rejected before insert (AC4)", async () => {
    db.booking.findMany.mockResolvedValue([{ startsAt: toInstant(MON, 10 * 60), endsAt: toInstant(MON, 11 * 60) }]);
    await expect(createBooking(carla, input, okGateway, now)).rejects.toBeInstanceOf(NotBookableError);
    expect(tx.booking.create).not.toHaveBeenCalled();
    const where = db.booking.findMany.mock.calls[0][0].where;
    expect(where.status).toEqual({ in: ["PENDING", "CONFIRMED"] });
  });

  it("rejects a start off the grid, outside the window, a length not offered, or in the past (AC4)", async () => {
    for (const bad of [
      { ...input, startsAt: toInstant(MON, 10 * 60 + 30) },
      { ...input, startsAt: toInstant(MON, 11 * 60), lengthMinutes: 120 as const }, // ends 13:00, window ends 12:00
      { ...input, lengthMinutes: 240 as const },
    ]) {
      await expect(createBooking(carla, bad, okGateway, now)).rejects.toBeInstanceOf(NotBookableError);
    }
    await expect(createBooking(carla, input, okGateway, new Date("2026-12-01T00:00:00Z"))).rejects.toBeInstanceOf(
      NotBookableError,
    );
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("rule 3: a declined card throws inside the transaction (rolled back) and the charge ref is never saved", async () => {
    const declined = { charge: vi.fn(async () => ({ ok: false as const, reason: "declined" as const })) };
    await expect(createBooking(carla, input, declined, now)).rejects.toBeInstanceOf(PaymentDeclinedError);
    expect(tx.booking.update).not.toHaveBeenCalled();
  });

  it("only clients can book", async () => {
    const photographer = { ...carla, id: "bruno", role: "PHOTOGRAPHER" as const };
    await expect(createBooking(photographer, input, okGateway, now)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("recognises the Postgres exclusion error by constraint name or SQLSTATE", () => {
    expect(isOverlapViolation(new Error('violates exclusion constraint "Booking_no_overlap"'))).toBe(true);
    expect(isOverlapViolation(new Error("Code: `23P01`"))).toBe(true);
    expect(isOverlapViolation(new Error("Unique constraint failed"))).toBe(false);
  });
});

describe("respondToBooking (spec 04)", () => {
  const anaUser = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
  const pendingRow = { photographerId: "ana", status: "PENDING", startsAt: toInstant(MON, 10 * 60) };

  it("accept writes CONFIRMED with a WHERE that still requires PENDING, own and not started (BR8)", async () => {
    db.booking.findUnique.mockResolvedValue(pendingRow);
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await expect(respondToBooking(anaUser, "b1", "accept", now)).resolves.toEqual({ status: "CONFIRMED", depositStatus: "PAID" });
    expect(db.booking.updateMany).toHaveBeenCalledWith({
      where: { id: "b1", photographerId: "ana", status: "PENDING", startsAt: { gt: now } },
      data: { status: "CONFIRMED", depositStatus: "PAID" },
    });
  });

  it("decline writes DECLINED + REFUNDED", async () => {
    db.booking.findUnique.mockResolvedValue(pendingRow);
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await respondToBooking(anaUser, "b1", "decline", now);
    expect(db.booking.updateMany.mock.calls[0][0].data).toEqual({ status: "DECLINED", depositStatus: "REFUNDED" });
  });

  it("another photographer or a client cannot answer (AC4)", async () => {
    db.booking.findUnique.mockResolvedValue(pendingRow);
    await expect(respondToBooking({ ...anaUser, id: "bruno" }, "b1", "accept", now)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(respondToBooking({ ...carla, id: "ana" }, "b1", "accept", now)).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("an already answered request is refused without writing (AC3)", async () => {
    db.booking.findUnique.mockResolvedValue({ ...pendingRow, status: "CONFIRMED" });
    await expect(respondToBooking(anaUser, "b1", "decline", now)).rejects.toBeInstanceOf(BookingConflictError);
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("if the row changed between read and write (count 0), report already answered (AC5, L10)", async () => {
    db.booking.findUnique.mockResolvedValue(pendingRow);
    db.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(respondToBooking(anaUser, "b1", "accept", now)).rejects.toThrow("already answered or cancelled");
  });
});

describe("cancelBooking (spec 05)", () => {
  const anaUser = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
  const H = 3_600_000;
  const row = (status: string, hoursAhead: number) => ({
    clientId: "carla",
    photographerId: "ana",
    status,
    startsAt: new Date(now.getTime() + hoursAhead * H),
  });
  const saw = (expectedStatus: "PENDING" | "CONFIRMED", expectedDeposit: "REFUNDED" | "FORFEITED") => ({
    expectedStatus,
    expectedDeposit,
  });

  it("client cancels a confirmed session 48h+ ahead: refunded, cancelledBy CLIENT, WHERE = expected status + not started", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 72));
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await expect(cancelBooking(carla, "b1", saw("CONFIRMED", "REFUNDED"), now)).resolves.toEqual({
      status: "CANCELLED",
      depositStatus: "REFUNDED",
    });
    expect(db.booking.updateMany).toHaveBeenCalledWith({
      where: { id: "b1", status: "CONFIRMED", startsAt: { gt: now } },
      data: { status: "CANCELLED", depositStatus: "REFUNDED", cancelledBy: "CLIENT" },
    });
  });

  it("client cancels a confirmed session inside 48h after being warned: deposit forfeited", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 47));
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await expect(cancelBooking(carla, "b1", saw("CONFIRMED", "FORFEITED"), now)).resolves.toEqual({
      status: "CANCELLED",
      depositStatus: "FORFEITED",
    });
  });

  it("a pending request can be cancelled even after its start: no startsAt filter in the WHERE (P3, Q-EXP)", async () => {
    db.booking.findUnique.mockResolvedValue(row("PENDING", -2));
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await cancelBooking(carla, "b1", saw("PENDING", "REFUNDED"), now);
    expect(db.booking.updateMany.mock.calls[0][0].where).toEqual({ id: "b1", status: "PENDING" });
  });

  it("STALE TAB: user saw PENDING (full refund), photographer accepted meanwhile, now <48h: refused, nothing written", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 30));
    await expect(cancelBooking(carla, "b1", saw("PENDING", "REFUNDED"), now)).rejects.toThrow("changed since you opened it");
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("BOUNDARY CROSSED: user was shown a refund, but the 48h line passed before submit: refused, nothing written", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 47.99));
    await expect(cancelBooking(carla, "b1", saw("CONFIRMED", "REFUNDED"), now)).rejects.toThrow("refund outcome changed");
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("photographer cancels inside 48h: client refunded, cancelledBy PHOTOGRAPHER", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 2));
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await cancelBooking(anaUser, "b1", saw("CONFIRMED", "REFUNDED"), now);
    expect(db.booking.updateMany.mock.calls[0][0].data).toEqual({
      status: "CANCELLED",
      depositStatus: "REFUNDED",
      cancelledBy: "PHOTOGRAPHER",
    });
  });

  it("strangers cannot cancel; nothing is written", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", 72));
    const s = saw("CONFIRMED", "REFUNDED");
    await expect(cancelBooking({ ...carla, id: "diego" }, "b1", s, now)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(cancelBooking({ ...anaUser, id: "bruno" }, "b1", s, now)).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("a started confirmed session or an already cancelled booking is refused without writing", async () => {
    db.booking.findUnique.mockResolvedValue(row("CONFIRMED", -1));
    await expect(cancelBooking(carla, "b1", saw("CONFIRMED", "FORFEITED"), now)).rejects.toThrow("already started");
    db.booking.findUnique.mockResolvedValue(row("CANCELLED", 72));
    await expect(cancelBooking(carla, "b1", saw("CONFIRMED", "REFUNDED"), now)).rejects.toBeInstanceOf(BookingConflictError);
    expect(db.booking.updateMany).not.toHaveBeenCalled();
  });

  it("row changed between read and write (count 0): refused (BR8)", async () => {
    db.booking.findUnique.mockResolvedValue(row("PENDING", 72));
    db.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(cancelBooking(carla, "b1", saw("PENDING", "REFUNDED"), now)).rejects.toThrow("changed since you opened it");
  });
});

describe("getDashboard (spec 06): own bookings only, no phone", () => {
  it("queries only the photographer's bookings and never selects the client phone", async () => {
    db.booking.findMany.mockResolvedValue([]);
    const anaUser = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
    await getDashboard(anaUser, "2026-12", now);
    const args = db.booking.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ photographerId: "ana" });
    expect(args.select).not.toHaveProperty("clientPhone");
    expect(args.select.client).toEqual({ select: { name: true } });
  });

  it("a client cannot open it", async () => {
    await expect(getDashboard(carla, "2026-12", now)).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.booking.findMany).not.toHaveBeenCalled();
  });
});

describe("notifications are sent after each booking change (spec 08, BR12)", () => {
  it("create → REQUESTED, accept → ACCEPTED, decline → DECLINED, cancel → CANCELLED; none on a refusal", async () => {
    await createBooking(carla, input, okGateway, now);
    expect(notifyBookingEvent).toHaveBeenLastCalledWith("b1", "REQUESTED");

    const anaUser = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
    const pendingRow = { photographerId: "ana", clientId: "carla", status: "PENDING", startsAt: toInstant(MON, 10 * 60) };
    db.booking.findUnique.mockResolvedValue(pendingRow);
    db.booking.updateMany.mockResolvedValue({ count: 1 });
    await respondToBooking(anaUser, "b2", "accept", now);
    expect(notifyBookingEvent).toHaveBeenLastCalledWith("b2", "ACCEPTED");
    await respondToBooking(anaUser, "b3", "decline", now);
    expect(notifyBookingEvent).toHaveBeenLastCalledWith("b3", "DECLINED");
    await cancelBooking(carla, "b4", { expectedStatus: "PENDING", expectedDeposit: "REFUNDED" }, now);
    expect(notifyBookingEvent).toHaveBeenLastCalledWith("b4", "CANCELLED");

    notifyBookingEvent.mockClear();
    db.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(respondToBooking(anaUser, "b5", "accept", now)).rejects.toBeInstanceOf(BookingConflictError);
    expect(notifyBookingEvent).not.toHaveBeenCalled();
  });
});
