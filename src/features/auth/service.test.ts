import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";

vi.mock("server-only", () => ({}));
const user = { create: vi.fn(), findUnique: vi.fn() };
vi.mock("@/lib/db", () => ({ db: { user } }));

const { createUser, verifyCredentials, EmailTakenError } = await import("./service");

beforeEach(() => vi.clearAllMocks());

describe("createUser (spec 01 AC3, AC11)", () => {
  it("stores a bcrypt hash, never the password, and returns only id and role", async () => {
    user.create.mockResolvedValue({ id: "u1", role: "CLIENT" });
    const result = await createUser({ name: "Eva", email: "eva@demo.test", password: "secret123", role: "CLIENT" });

    const { data, select } = user.create.mock.calls[0][0];
    expect(data.password).toBeUndefined();
    expect(await bcrypt.compare("secret123", data.passwordHash)).toBe(true);
    expect(select).toEqual({ id: true, role: true });
    expect(result).toEqual({ id: "u1", role: "CLIENT" });
  });

  it("turns a unique-email violation into EmailTakenError", async () => {
    user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }),
    );
    await expect(
      createUser({ name: "Ana", email: "ana@demo.test", password: "secret123", role: "CLIENT" }),
    ).rejects.toBeInstanceOf(EmailTakenError);
  });
});

describe("verifyCredentials (spec 01 AC10)", () => {
  it("returns id and role on a match, without the hash", async () => {
    user.findUnique.mockResolvedValue({ id: "u1", role: "PHOTOGRAPHER", passwordHash: await bcrypt.hash("demo1234", 4) });
    expect(await verifyCredentials({ email: "ana@demo.test", password: "demo1234" })).toEqual({ id: "u1", role: "PHOTOGRAPHER" });
  });

  it("returns null for a wrong password or an unknown email", async () => {
    user.findUnique.mockResolvedValue({ id: "u1", role: "CLIENT", passwordHash: await bcrypt.hash("demo1234", 4) });
    expect(await verifyCredentials({ email: "carla@demo.test", password: "wrong" })).toBeNull();
    user.findUnique.mockResolvedValue(null);
    expect(await verifyCredentials({ email: "nobody@demo.test", password: "demo1234" })).toBeNull();
  });
});
