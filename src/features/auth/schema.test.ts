import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./schema";

const valid = { name: "Eva", email: "eva@demo.test", password: "12345678", role: "CLIENT" };

function errorsFor(input: Record<string, unknown>) {
  const r = signupSchema.safeParse(input);
  return r.success ? {} : r.error.flatten().fieldErrors;
}

describe("signup schema (spec 01 AC4, AC5, BR15)", () => {
  it("accepts valid input for both roles", () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
    expect(signupSchema.safeParse({ ...valid, role: "PHOTOGRAPHER" }).success).toBe(true);
  });

  it("stores email trimmed and lowercase, so uniqueness ignores case", () => {
    const r = signupSchema.parse({ ...valid, email: "  ANA@Demo.Test " });
    expect(r.email).toBe("ana@demo.test");
  });

  it("login lowercases the email too, so any case logs in (AC5)", () => {
    expect(loginSchema.parse({ email: " ANA@Demo.Test ", password: "x" }).email).toBe("ana@demo.test");
  });

  it("rejects an empty or too long name and an invalid email", () => {
    expect(errorsFor({ ...valid, name: "   " }).name).toEqual(["Enter your name"]);
    expect(errorsFor({ ...valid, name: "a".repeat(81) }).name).toEqual(["Name is too long"]);
    expect(signupSchema.safeParse({ ...valid, name: "a".repeat(80) }).success).toBe(true);
    expect(errorsFor({ ...valid, email: "not-an-email" }).email).toEqual(["Enter a valid email"]);
  });

  it("enforces password length 8–72 at the boundaries", () => {
    expect(errorsFor({ ...valid, password: "1234567" }).password).toEqual(["Use at least 8 characters"]);
    expect(errorsFor({ ...valid, password: "a".repeat(73) }).password).toEqual(["Use at most 72 characters"]);
    expect(signupSchema.safeParse({ ...valid, password: "a".repeat(8) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...valid, password: "a".repeat(72) }).success).toBe(true);
  });

  it("requires a role and rejects anything but CLIENT or PHOTOGRAPHER", () => {
    expect(errorsFor({ ...valid, role: null }).role).toEqual(["Choose client or photographer"]);
    expect(errorsFor({ ...valid, role: "ADMIN" }).role).toEqual(["Choose client or photographer"]);
  });
});
