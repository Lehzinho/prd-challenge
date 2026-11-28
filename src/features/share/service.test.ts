import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const booking = { findUnique: vi.fn() };
vi.mock("@/lib/db", () => ({ db: { booking } }));
const { getSharedBooking } = await import("./service");

const token = "A".repeat(32);
beforeEach(() => vi.clearAllMocks());

// Spec 07 AC1, AC3.
describe("getSharedBooking", () => {
  it("malformed tokens never reach the DB", async () => {
    for (const bad of ["", "short", "A".repeat(31), "A".repeat(33), "../../etc/passwd" + "A".repeat(16), "A".repeat(31) + "!"]) {
      expect(await getSharedBooking(bad)).toBeNull();
    }
    expect(booking.findUnique).not.toHaveBeenCalled();
  });

  it("unknown token → null (404)", async () => {
    booking.findUnique.mockResolvedValue(null);
    expect(await getSharedBooking(token)).toBeNull();
  });

  it("selects only public fields: no phone, note, money, client", async () => {
    booking.findUnique.mockResolvedValue(null);
    await getSharedBooking(token);
    const { where, select } = booking.findUnique.mock.calls[0][0];
    expect(where).toEqual({ shareToken: token });
    expect(Object.keys(select).sort()).toEqual(["endsAt", "location", "photographer", "startsAt", "status"]);
    expect(select.photographer).toEqual({ select: { name: true } });
  });
});
