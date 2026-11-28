// Runs before and after the Playwright suite (playwright.config.ts): removes everything the E2E tests
// create in the dev DB, so demo data stays as the seed left it. Also cleans leftovers of an aborted run.
// Always the DB in DATABASE_URL / .env, even when E2E_BASE_URL points at another server.
// It only touches rows E2E marks: bookings at E2E_LOCATION, and users whose email starts with e2e-/photog-.
import { PrismaClient } from "@prisma/client";

export const E2E_LOCATION = "E2E test location";
export const E2E_EMAIL_PREFIXES = ["e2e-", "photog-"];

export default async function cleanup() {
  if (!process.env.DATABASE_URL) process.loadEnvFile?.(".env");
  const prisma = new PrismaClient();
  try {
    const users = await prisma.user.findMany({
      where: { OR: E2E_EMAIL_PREFIXES.map((p) => ({ email: { startsWith: p, endsWith: "@demo.test" } })) },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    const bookings = await prisma.booking.deleteMany({
      where: { OR: [{ location: E2E_LOCATION }, { clientId: { in: ids } }, { photographerId: { in: ids } }] },
    });
    const deleted = await prisma.user.deleteMany({ where: { id: { in: ids } } }); // profiles/windows cascade
    if (bookings.count || deleted.count) {
      console.log(`[e2e cleanup] removed ${bookings.count} bookings, ${deleted.count} users`);
    }
  } finally {
    await prisma.$disconnect();
  }
}
