import { describe, expect, it } from "vitest";
import { toPublicView } from "./view";

// Spec 07 AC1, AC2 (BR10, DEV-2, DEV-3, A4, A28).
const now = new Date("2026-12-01T12:00:00Z");
// A row as it could come from a careless query, with private fields attached.
const row = {
  status: "CONFIRMED" as const,
  startsAt: new Date("2026-12-05T13:00:00Z"),
  endsAt: new Date("2026-12-05T14:00:00Z"),
  location: "Parque Ibirapuera, Portão 3",
  photographer: { name: "Ana Souza" },
  clientPhone: "+5511987654321",
  note: "Family, 4 people",
  depositCents: 7500,
  client: { name: "Carla Mendes", email: "carla@demo.test" },
};

describe("toPublicView", () => {
  it("returns exactly photographer name, start, end, status and address (AC1)", () => {
    const v = toPublicView(row, now);
    expect(Object.keys(v).sort()).toEqual(["address", "endsAt", "photographerName", "startsAt", "status"]);
    expect(v).toMatchObject({ photographerName: "Ana Souza", status: "CONFIRMED", address: "Parque Ibirapuera, Portão 3" });
    const text = JSON.stringify(v);
    for (const secret of ["+5511987654321", "Family, 4 people", "7500", "Carla", "carla@demo.test"]) {
      expect(text).not.toContain(secret);
    }
  });

  it.each(["CANCELLED", "DECLINED"] as const)("a %s booking hides the address (AC2)", (status) => {
    expect(toPublicView({ ...row, status }, now).address).toBeNull();
  });

  it("pending keeps the address; an ended confirmed session shows as Completed", () => {
    expect(toPublicView({ ...row, status: "PENDING" }, now).address).toBe("Parque Ibirapuera, Portão 3");
    expect(toPublicView(row, new Date("2026-12-06T00:00:00Z")).status).toBe("COMPLETED");
  });
});
