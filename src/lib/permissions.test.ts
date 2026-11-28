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

  it("each role lands on its own home, which is also where a wrong-role visit goes", () => {
    expect(roleHome("CLIENT")).toBe("/bookings");
    expect(roleHome("PHOTOGRAPHER")).toBe("/dashboard");
  });
});
