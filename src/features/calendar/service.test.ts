import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = { photographerProfile: { findUnique: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) } };
vi.mock("@/lib/db", () => ({ db }));
const { getCalendarFeed, resetIcsToken } = await import("./service");
const { ForbiddenError } = await import("@/lib/permissions");

const token = "A".repeat(32);
beforeEach(() => vi.clearAllMocks());

// Spec 10 AC2, AC3, AC4.
describe("getCalendarFeed", () => {
  it("malformed tokens never reach the DB; unknown token → null (404)", async () => {
    for (const bad of ["", "short", "A".repeat(33), "A".repeat(31) + "/"]) expect(await getCalendarFeed(bad)).toBeNull();
    expect(db.photographerProfile.findUnique).not.toHaveBeenCalled();
    db.photographerProfile.findUnique.mockResolvedValue(null);
    expect(await getCalendarFeed(token)).toBeNull();
  });

  it("only CONFIRMED sessions of the token's photographer; never selects phone or money", async () => {
    db.photographerProfile.findUnique.mockResolvedValue({ user: { name: "Ana", bookingsReceived: [] } });
    await getCalendarFeed(token);
    const args = db.photographerProfile.findUnique.mock.calls[0][0];
    expect(args.where).toEqual({ icsToken: token });
    const bookings = args.select.user.select.bookingsReceived;
    expect(bookings.where).toEqual({ status: "CONFIRMED" });
    const keys = Object.keys(bookings.select);
    for (const secret of ["clientPhone", "depositCents", "totalCents", "hourlyRateCents", "shareToken"]) expect(keys).not.toContain(secret);
    expect(bookings.select.client).toEqual({ select: { name: true } });
  });

  it("returns ICS text with the photographer's confirmed sessions", async () => {
    db.photographerProfile.findUnique.mockResolvedValue({
      user: {
        name: "Ana",
        bookingsReceived: [
          { id: "b1", startsAt: new Date("2026-12-05T13:00:00Z"), endsAt: new Date("2026-12-05T14:00:00Z"), location: "SP", note: "n", client: { name: "Diego" } },
        ],
      },
    });
    const ics = await getCalendarFeed(token);
    expect(ics).toContain("SUMMARY:Photo session: Diego");
  });
});

describe("resetIcsToken (AC4)", () => {
  it("writes a new 32-char token for the photographer's own profile; clients refused", async () => {
    const ana = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
    const t1 = await resetIcsToken(ana);
    const t2 = await resetIcsToken(ana);
    expect(t1).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(t1).not.toBe(t2);
    expect(db.photographerProfile.updateMany).toHaveBeenCalledWith({ where: { userId: "ana" }, data: { icsToken: t1 } });
    await expect(resetIcsToken({ ...ana, role: "CLIENT" })).rejects.toBeInstanceOf(ForbiddenError);
    db.photographerProfile.updateMany.mockResolvedValueOnce({ count: 0 }); // no profile saved yet
    await expect(resetIcsToken(ana)).rejects.toThrow("Save your profile first");
  });
});
