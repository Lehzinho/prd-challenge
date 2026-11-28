import { describe, expect, it } from "vitest";
import { can, roleHome } from "./permissions";

// Spec 01 Permissions table + AC1/AC2/AC8 (role homes, wrong-role redirect target).
const client = { id: "c1", role: "CLIENT" as const };
const photographer = { id: "p1", role: "PHOTOGRAPHER" as const };

describe("role areas (spec 01)", () => {
  it("only clients use the client area", () => {
    expect(can.useClientArea(client)).toBe(true);
    expect(can.useClientArea(photographer)).toBe(false);
  });

  it("only photographers use the photographer area", () => {
    expect(can.usePhotographerArea(photographer)).toBe(true);
    expect(can.usePhotographerArea(client)).toBe(false);
  });

  it("a photographer edits only their own schedule; clients never (spec 02 AC7)", () => {
    expect(can.editSchedule(photographer, "p1")).toBe(true);
    expect(can.editSchedule(photographer, "p2")).toBe(false);
    expect(can.editSchedule(client, "c1")).toBe(false);
  });

  it("only clients book; a booking is visible to its client and its photographer only (spec 03 AC7)", () => {
    expect(can.createBooking(client)).toBe(true);
    expect(can.createBooking(photographer)).toBe(false);
    const b = { clientId: "c1", photographerId: "p1" };
    expect(can.viewBooking(client, b)).toBe(true);
    expect(can.viewBooking(photographer, b)).toBe(true);
    expect(can.viewBooking({ id: "c2", role: "CLIENT" }, b)).toBe(false);
    expect(can.viewBooking({ id: "p2", role: "PHOTOGRAPHER" }, b)).toBe(false);
    // ids must match the right side: a photographer whose id equals the clientId sees nothing
    expect(can.viewBooking({ id: "c1", role: "PHOTOGRAPHER" }, b)).toBe(false);
  });

  it("only the photographer who received a request can answer it (spec 04 AC4)", () => {
    expect(can.respondToBooking(photographer, { photographerId: "p1" })).toBe(true);
    expect(can.respondToBooking({ id: "p2", role: "PHOTOGRAPHER" }, { photographerId: "p1" })).toBe(false);
    expect(can.respondToBooking({ id: "p1", role: "CLIENT" }, { photographerId: "p1" })).toBe(false);
  });

  it("only the booking's own client or photographer can cancel it (spec 05)", () => {
    const b = { clientId: "c1", photographerId: "p1" };
    expect(can.cancelBooking(client, b)).toBe(true);
    expect(can.cancelBooking(photographer, b)).toBe(true);
    expect(can.cancelBooking({ id: "c2", role: "CLIENT" }, b)).toBe(false);
    expect(can.cancelBooking({ id: "p1", role: "CLIENT" }, b)).toBe(false);
  });

  it("each role lands on its own home, which is also where a wrong-role visit goes", () => {
    expect(roleHome("CLIENT")).toBe("/bookings");
    expect(roleHome("PHOTOGRAPHER")).toBe("/dashboard");
  });
});
