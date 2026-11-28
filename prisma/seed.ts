import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Demo accounts for reviewers (ASSUMPTIONS A12). Documented in the README.
// Idempotent: upsert by email. Later specs extend this file.
const users = [
  { email: "ana@demo.test", name: "Ana Souza", role: "PHOTOGRAPHER" as const },
  { email: "bruno@demo.test", name: "Bruno Lima", role: "PHOTOGRAPHER" as const },
  { email: "carla@demo.test", name: "Carla Mendes", role: "CLIENT" as const },
  { email: "diego@demo.test", name: "Diego Rocha", role: "CLIENT" as const },
];

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
    });
  }
  console.log(`Seed done: ${users.length} demo users`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
