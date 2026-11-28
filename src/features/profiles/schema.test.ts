import { describe, expect, it } from "vitest";
import { profileSchema } from "./schema";

// Spec 02 AC2 (A14, A15, Q-T3).
const valid = { name: "Ana", city: "São Paulo", bio: "Portraits.", hourlyRate: "250,50", sessionLengths: ["120", "60"] };

function errorsFor(input: Record<string, unknown>) {
  const r = profileSchema.safeParse(input);
  return r.success ? {} : r.error.flatten().fieldErrors;
}

describe("profile schema", () => {
  it("parses the rate into cents and sorts session lengths", () => {
    const r = profileSchema.parse(valid);
    expect(r.hourlyRate).toBe(25050);
    expect(r.sessionLengths).toEqual([60, 120]);
  });

  it("rejects rates that are not amounts or are out of range", () => {
    expect(errorsFor({ ...valid, hourlyRate: "abc" }).hourlyRate).toEqual(["Enter an amount like 250 or 250,50"]);
    expect(errorsFor({ ...valid, hourlyRate: "0" }).hourlyRate).toEqual(["Rate must be between R$ 1,00 and R$ 10.000,00"]);
    expect(errorsFor({ ...valid, hourlyRate: "10000,01" }).hourlyRate).toEqual(["Rate must be between R$ 1,00 and R$ 10.000,00"]);
    expect(profileSchema.safeParse({ ...valid, hourlyRate: "1" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, hourlyRate: "10000" }).success).toBe(true);
  });

  it("requires at least one offered length, from the allowed set", () => {
    expect(errorsFor({ ...valid, sessionLengths: [] }).sessionLengths).toEqual(["Choose at least one session length"]);
    expect(profileSchema.safeParse({ ...valid, sessionLengths: ["90"] }).success).toBe(false);
  });

  it("requires bio and city, with size limits", () => {
    expect(errorsFor({ ...valid, bio: "  " }).bio).toEqual(["Write a short bio"]);
    expect(errorsFor({ ...valid, bio: "a".repeat(1001) }).bio).toEqual(["Bio is too long (max 1000 characters)"]);
    expect(errorsFor({ ...valid, city: "" }).city).toEqual(["Enter your city"]);
  });
});
