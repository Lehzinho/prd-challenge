import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

vi.mock("server-only", () => ({}));
const db = { booking: { findUnique: vi.fn() }, review: { create: vi.fn(), findMany: vi.fn() } };
vi.mock("@/lib/db", () => ({ db }));
const { createReview, getPublicReviews, ReviewConflictError } = await import("./service");
const { ForbiddenError } = await import("@/lib/permissions");

const carla = { id: "carla", email: "carla@demo.test", name: "Carla", role: "CLIENT" as const };
const now = new Date("2026-12-10T12:00:00Z");
const completed = { clientId: "carla", status: "CONFIRMED", endsAt: new Date("2026-12-09T12:00:00Z"), review: null };
const input = { bookingId: "b1", rating: 5, text: "Great" };

beforeEach(() => vi.clearAllMocks());

// Spec 09 AC2.
describe("createReview", () => {
  it("the client reviews a completed session", async () => {
    db.booking.findUnique.mockResolvedValue(completed);
    await createReview(carla, input, now);
    expect(db.review.create).toHaveBeenCalledWith({ data: { bookingId: "b1", rating: 5, text: "Great" }, select: { id: true } });
  });

  it("someone else, or an unknown booking, is refused without writing", async () => {
    db.booking.findUnique.mockResolvedValue(completed);
    await expect(createReview({ ...carla, id: "diego" }, input, now)).rejects.toBeInstanceOf(ForbiddenError);
    db.booking.findUnique.mockResolvedValue(null);
    await expect(createReview(carla, input, now)).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.review.create).not.toHaveBeenCalled();
  });

  it("an upcoming session or an already reviewed one is refused without writing", async () => {
    db.booking.findUnique.mockResolvedValue({ ...completed, endsAt: new Date("2026-12-11T12:00:00Z") });
    await expect(createReview(carla, input, now)).rejects.toThrow("once the session has taken place");
    db.booking.findUnique.mockResolvedValue({ ...completed, review: { id: "r1" } });
    await expect(createReview(carla, input, now)).rejects.toThrow("already reviewed");
    expect(db.review.create).not.toHaveBeenCalled();
  });

  it("a double submit that hits the unique bookingId becomes 'already reviewed'", async () => {
    db.booking.findUnique.mockResolvedValue(completed);
    db.review.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("Unique", { code: "P2002", clientVersion: "t" }));
    await expect(createReview(carla, input, now)).rejects.toBeInstanceOf(ReviewConflictError);
  });
});

// Spec 09 AC3: public data is first name, rating, text, date only.
describe("getPublicReviews", () => {
  it("returns the summary and the latest 20, reviewer first name only", async () => {
    db.review.findMany
      .mockResolvedValueOnce([{ rating: 5 }, { rating: 4 }])
      .mockResolvedValueOnce([
        { id: "r1", rating: 5, text: "Lovely", createdAt: now, booking: { client: { name: "Carla Mendes" } } },
      ]);
    const r = await getPublicReviews("ana");
    expect(r).toMatchObject({ average: 4.5, count: 2, reviews: [{ id: "r1", rating: 5, text: "Lovely", reviewer: "Carla" }] });
    expect(JSON.stringify(r)).not.toContain("Mendes");
    const latest = db.review.findMany.mock.calls[1][0];
    expect(latest).toMatchObject({ where: { booking: { photographerId: "ana" } }, orderBy: { createdAt: "desc" }, take: 20 });
  });
});
