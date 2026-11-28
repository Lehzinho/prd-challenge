import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const availabilityRule = { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() };
const blockedDate = { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() };
vi.mock("@/lib/db", () => ({ db: { availabilityRule, blockedDate } }));

const { windowConflicts, isTodayOrLater, addWindow, removeWindow, removeBlockedDate, addBlockedDate, AvailabilityError } =
  await import("./service");
const { windowSchema } = await import("./schema");
const { ForbiddenError } = await import("@/lib/permissions");

const ana = { id: "ana", email: "ana@demo.test", name: "Ana", role: "PHOTOGRAPHER" as const };
const w = (weekday: number, start: number, end: number) => ({ weekday, startMinute: start * 60, endMinute: end * 60 });

beforeEach(() => vi.clearAllMocks());

describe("weekly windows (spec 02 AC3, T5)", () => {
  it("rejects an overlap on the same weekday; touching or another day is fine", () => {
    const existing = [w(1, 9, 12)];
    expect(windowConflicts(existing, w(1, 11, 14))).toBe(true);
    expect(windowConflicts(existing, w(1, 8, 10))).toBe(true);
    expect(windowConflicts(existing, w(1, 12, 14))).toBe(false);
    expect(windowConflicts(existing, w(2, 9, 12))).toBe(false);
  });

  it("schema: end must be after start, whole hours up to midnight", () => {
    expect(windowSchema.safeParse({ weekday: "1", startHour: "12", endHour: "12" }).success).toBe(false);
    expect(windowSchema.safeParse({ weekday: "7", startHour: "9", endHour: "12" }).success).toBe(false);
    expect(windowSchema.parse({ weekday: "6", startHour: "20", endHour: "24" })).toEqual(w(6, 20, 24));
  });

  it("addWindow refuses an overlap and does not write", async () => {
    availabilityRule.findMany.mockResolvedValue([w(1, 9, 12)]);
    await expect(addWindow(ana, w(1, 10, 11))).rejects.toBeInstanceOf(AvailabilityError);
    expect(availabilityRule.create).not.toHaveBeenCalled();
  });
});

describe("blocked dates (A17)", () => {
  const now = new Date("2026-11-30T12:00:00Z"); // 09:00 in São Paulo on 2026-11-30
  it("today or later only", () => {
    expect(isTodayOrLater("2026-11-30", now)).toBe(true);
    expect(isTodayOrLater("2026-11-29", now)).toBe(false);
  });

  it("addBlockedDate refuses a past date without writing", async () => {
    await expect(addBlockedDate(ana, "2026-11-29", now)).rejects.toBeInstanceOf(AvailabilityError);
    expect(blockedDate.create).not.toHaveBeenCalled();
  });
});

describe("ownership (spec 02 AC7)", () => {
  it("cannot remove another photographer's window or blocked date", async () => {
    availabilityRule.findUnique.mockResolvedValue({ photographerId: "bruno" });
    blockedDate.findUnique.mockResolvedValue({ photographerId: "bruno" });
    await expect(removeWindow(ana, "r1")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeBlockedDate(ana, "b1")).rejects.toBeInstanceOf(ForbiddenError);
    expect(availabilityRule.delete).not.toHaveBeenCalled();
    expect(blockedDate.delete).not.toHaveBeenCalled();
  });

  it("removing a row that is already gone is a no-op, not an error", async () => {
    availabilityRule.findUnique.mockResolvedValue(null);
    await expect(removeWindow(ana, "gone")).resolves.toBeUndefined();
    expect(availabilityRule.delete).not.toHaveBeenCalled();
  });

  it("removes own window", async () => {
    availabilityRule.findUnique.mockResolvedValue({ photographerId: "ana" });
    await removeWindow(ana, "r1");
    expect(availabilityRule.delete).toHaveBeenCalledWith({ where: { id: "r1" }, select: { id: true } });
  });
});
