// `npm run reminders` (spec 08, N3): writes the 24-hour reminders (email to both parties, SMS to the
// client) to the outbox. Safe to run any number of times. Uses its own Prisma client (not src/lib/db,
// which is server-only).
import { PrismaClient } from "@prisma/client";
import { runReminders } from "../src/features/notifications/outbox";

const prisma = new PrismaClient();

runReminders(prisma)
  .then((r) => console.log(`[reminders] checked ${r.checked} confirmed sessions in the next 24h, ${r.due} due, ${r.written} messages written`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
