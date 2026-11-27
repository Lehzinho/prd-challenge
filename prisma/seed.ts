import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Demo accounts for reviewers. Documented in the README.
const users = [
  { email: "admin@demo.test", name: "Admin Demo", role: "ADMIN" as const },
  { email: "member@demo.test", name: "Member Demo", role: "MEMBER" as const },
];

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);
  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
    });
    const count = await prisma.task.count({ where: { ownerId: user.id } });
    if (count === 0) {
      await prisma.task.createMany({
        data: [
          { title: `${u.name}: first task`, ownerId: user.id },
          { title: `${u.name}: in progress`, status: "IN_PROGRESS", ownerId: user.id },
        ],
      });
    }
  }
  console.log("Seed done");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
