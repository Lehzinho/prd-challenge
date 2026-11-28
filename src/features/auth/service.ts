import "server-only";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { LoginInput, SignupInput } from "./schema";

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists.");
    this.name = "EmailTakenError";
  }
}

const sessionFields = { id: true, role: true } as const;

// The unique index on User.email decides races between two signups (A9).
export async function createUser(input: SignupInput) {
  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    return await db.user.create({
      data: { name: input.name, email: input.email, role: input.role, passwordHash },
      select: sessionFields,
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new EmailTakenError();
    }
    throw e;
  }
}

// Returns { id, role } on a match, null otherwise. Callers show one generic message.
export async function verifyCredentials(input: LoginInput) {
  const user = await db.user.findUnique({
    where: { email: input.email },
    select: { ...sessionFields, passwordHash: true },
  });
  const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !valid) return null;
  return { id: user.id, role: user.role };
}
