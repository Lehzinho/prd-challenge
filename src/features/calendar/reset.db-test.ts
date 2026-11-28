// Spec 10 AC4 on the real DB: after "Reset link" the old feed URL stops working and the new one works.
// Uses Bruno's profile and puts his original token back afterwards, so no real subscription breaks.
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");

const { db } = await import("@/lib/db");
const { getCalendarFeed, resetIcsToken } = await import("./service");

let bruno: { id: string; email: string; name: string; role: "CLIENT" | "PHOTOGRAPHER" } | null = null;
let original: string | null = null;

afterAll(async () => {
  if (bruno && original) await db.photographerProfile.update({ where: { userId: bruno.id }, data: { icsToken: original } });
  await db.$disconnect();
});

describe("resetIcsToken", () => {
  it("the old link returns nothing after a reset; the new link returns the feed", async () => {
    bruno = await db.user.findUniqueOrThrow({ where: { email: "bruno@demo.test" }, select: { id: true, email: true, name: true, role: true } });
    original = (await db.photographerProfile.findUniqueOrThrow({ where: { userId: bruno.id }, select: { icsToken: true } })).icsToken;
    expect(await getCalendarFeed(original)).toContain("BEGIN:VCALENDAR");

    const fresh = await resetIcsToken(bruno);
    expect(fresh).not.toBe(original);
    expect(await getCalendarFeed(original)).toBeNull(); // old URL → 404
    expect(await getCalendarFeed(fresh)).toContain("X-WR-CALNAME:Lenslink – Bruno Lima");
  });
});
