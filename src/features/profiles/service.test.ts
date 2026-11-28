import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const user = { findMany: vi.fn(), findFirst: vi.fn() };
const booking = { findMany: vi.fn<(args: { where: { status: unknown }; select: unknown }) => Promise<never[]>>(async () => []) };
vi.mock("@/lib/db", () => ({ db: { user, booking } }));

const { listPhotographers, getPublicProfile } = await import("./service");

beforeEach(() => vi.clearAllMocks());

// Collects every key of a Prisma `select` tree.
function selectedKeys(select: Record<string, unknown>): string[] {
  return Object.entries(select).flatMap(([k, v]) =>
    v && typeof v === "object" && "select" in v ? [k, ...selectedKeys((v as { select: Record<string, unknown> }).select)] : [k],
  );
}

describe("public photographer queries", () => {
  it("BR9: list only photographers with a profile, a session length and a weekly window", async () => {
    user.findMany.mockResolvedValue([]);
    await listPhotographers();
    const { where } = user.findMany.mock.calls[0][0];
    expect(where.role).toBe("PHOTOGRAPHER");
    expect(where.profile).toEqual({ is: { sessionLengths: { isEmpty: false } } });
    expect(where.availabilityRules).toEqual({ some: {} });
  });

  it("BR11 / AUTH-PUB: public results never select email, password or other people's data", async () => {
    user.findMany.mockResolvedValue([]);
    user.findFirst.mockResolvedValue(null);
    await listPhotographers();
    await getPublicProfile("p1", {});
    const keys = [
      ...selectedKeys(user.findMany.mock.calls[0][0].select),
      ...selectedKeys(user.findFirst.mock.calls[0][0].select),
    ];
    expect(keys).not.toContain("email");
    expect(keys).not.toContain("passwordHash");
    expect(keys).not.toContain("bookingsReceived");
  });

  it("BR11: busy times come from PENDING/CONFIRMED bookings, start and end only", async () => {
    user.findFirst.mockResolvedValue({
      id: "p1", name: "Ana",
      profile: { bio: "b", city: "SP", hourlyRateCents: 25000, sessionLengths: [60] },
      availabilityRules: [], blockedDates: [],
    });
    await getPublicProfile("p1", {});
    const args = booking.findMany.mock.calls[0][0];
    expect(args.where.status).toEqual({ in: ["PENDING", "CONFIRMED"] });
    expect(args.select).toEqual({ startsAt: true, endsAt: true });
  });

  it("uses the chosen length only if offered, otherwise the shortest (AC4, A16)", async () => {
    const row = {
      id: "p1",
      name: "Ana",
      profile: { bio: "b", city: "SP", hourlyRateCents: 25000, sessionLengths: [120, 240] },
      availabilityRules: [{ weekday: 1, startMinute: 540, endMinute: 720 }],
      blockedDates: [],
    };
    user.findFirst.mockResolvedValue(row);
    expect((await getPublicProfile("p1", { length: 240 }))?.length).toBe(240);
    expect((await getPublicProfile("p1", { length: 60 }))?.length).toBe(120);
    expect((await getPublicProfile("p1", {}))?.length).toBe(120);
  });

  it("returns null for an unknown or unlisted photographer (404)", async () => {
    user.findFirst.mockResolvedValue(null);
    expect(await getPublicProfile("nope", {})).toBeNull();
  });
});
