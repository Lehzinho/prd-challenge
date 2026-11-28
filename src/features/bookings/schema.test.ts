import { describe, expect, it } from "vitest";
import { bookingSchema, isExpiryValid } from "./schema";

// Spec 03 AC8 (C3, B5, A21).
const valid = {
  photographerId: "ana",
  startsAt: "2026-11-30T13:00:00.000Z",
  lengthMinutes: "60",
  location: "Parque Ibirapuera",
  note: "Family, 4 people",
  clientPhone: "+55 (11) 98765-4321",
  cardNumber: "4242 4242 4242 4242",
  cardExpiry: "12/99",
  cardCvc: "123",
};
const errorsFor = (o: Record<string, unknown>) => {
  const r = bookingSchema.safeParse(o);
  return r.success ? {} : r.error.flatten().fieldErrors;
};

describe("booking form schema", () => {
  it("normalises phone to E.164 and card number to digits", () => {
    const r = bookingSchema.parse(valid);
    expect(r.clientPhone).toBe("+5511987654321");
    expect(r.cardNumber).toBe("4242424242424242");
    expect(r.lengthMinutes).toBe(60);
  });

  it("requires a country code on the phone", () => {
    expect(errorsFor({ ...valid, clientPhone: "11 98765-4321" }).clientPhone).toBeDefined();
    expect(errorsFor({ ...valid, clientPhone: "+0 123" }).clientPhone).toBeDefined();
  });

  it("location 1–200 and note 1–500 are required", () => {
    expect(errorsFor({ ...valid, location: " " }).location).toEqual(["Enter the shoot location"]);
    expect(errorsFor({ ...valid, location: "a".repeat(201) }).location).toBeDefined();
    expect(errorsFor({ ...valid, note: "" }).note).toBeDefined();
    expect(errorsFor({ ...valid, note: "a".repeat(501) }).note).toBeDefined();
    expect(bookingSchema.safeParse({ ...valid, location: "a".repeat(200), note: "a".repeat(500) }).success).toBe(true);
  });

  it("only offered session lengths", () => {
    expect(bookingSchema.safeParse({ ...valid, lengthMinutes: "90" }).success).toBe(false);
  });

  it("card expiry MM/YY not in the past; CVC 3–4 digits", () => {
    const now = new Date("2026-11-15T00:00:00Z");
    expect(isExpiryValid("11/26", now)).toBe(true);
    expect(isExpiryValid("10/26", now)).toBe(false);
    expect(isExpiryValid("13/27", now)).toBe(false);
    expect(errorsFor({ ...valid, cardCvc: "12" }).cardCvc).toBeDefined();
  });

  it("uses the São Paulo month: 30 Nov 22:00 in São Paulo is 1 Dec UTC, and 11/26 is still valid", () => {
    const lateNov30 = new Date("2026-12-01T01:00:00Z"); // 22:00 on 30 Nov in São Paulo
    expect(isExpiryValid("11/26", lateNov30)).toBe(true);
    expect(isExpiryValid("11/26", new Date("2026-12-01T03:00:00Z"))).toBe(false); // 00:00 on 1 Dec in São Paulo
  });
});
