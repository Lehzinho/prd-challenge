import { describe, expect, it } from "vitest";
import { buildEventMessages, buildReminderMessages, dueForReminder, reminderSms, SMS_MAX, type BookingForMessages, type EventKind } from "./messages";

// Spec 08 AC1–AC3 (BR12, BR13, N1, N3, N4, A29).
const H = 3_600_000;
const booking: BookingForMessages = {
  id: "b1",
  startsAt: new Date("2026-12-05T13:00:00Z"), // 10:00 São Paulo
  endsAt: new Date("2026-12-05T14:00:00Z"),
  location: "Parque Ibirapuera",
  clientPhone: "+5511987654321",
  shareToken: "T".repeat(32),
  status: "CONFIRMED",
  depositCents: 7500,
  depositStatus: "PAID",
  cancelledBy: null,
  createdAt: new Date("2026-11-20T12:00:00Z"),
  client: { id: "carla", name: "Carla", email: "carla@demo.test" },
  photographer: { id: "ana", name: "Ana", email: "ana@demo.test" },
};

describe("event emails (AC1)", () => {
  it.each(["REQUESTED", "ACCEPTED", "DECLINED", "CANCELLED"] as EventKind[])("%s: one email to the client, one to the photographer", (kind) => {
    const msgs = buildEventMessages(kind, booking);
    expect(msgs.map((m) => [m.recipientId, m.channel, m.to, m.kind])).toEqual([
      ["carla", "EMAIL", "carla@demo.test", kind],
      ["ana", "EMAIL", "ana@demo.test", kind],
    ]);
    expect(new Set(msgs.map((m) => m.dedupeKey)).size).toBe(2);
    for (const m of msgs) {
      expect(m.subject).toBeTruthy();
      expect(m.body).toContain("Sat 5 Dec, 10:00–11:00");
    }
  });

  it("REQUESTED: the client's email is the confirmation with the deposit; the photographer is asked to answer", () => {
    const [toClient, toPhotographer] = buildEventMessages("REQUESTED", booking);
    expect(toClient.subject).toBe("Booking request sent to Ana");
    expect(toClient.body).toMatch(/Deposit paid: R\$\s75,00/);
    expect(toPhotographer.subject).toBe("New booking request from Carla");
    expect(toPhotographer.body).toContain("/dashboard");
  });

  it("the share link goes to the client only; no email contains the phone", () => {
    for (const kind of ["REQUESTED", "ACCEPTED"] as EventKind[]) {
      const [toClient, toPhotographer] = buildEventMessages(kind, booking);
      expect(toClient.body).toContain(`/booking/${"T".repeat(32)}`);
      expect(toPhotographer.body).not.toContain("/booking/T");
    }
    const all = (["REQUESTED", "ACCEPTED", "DECLINED", "CANCELLED"] as EventKind[]).flatMap((k) => buildEventMessages(k, booking));
    expect(all.some((m) => m.body.includes("+5511987654321"))).toBe(false);
  });

  it("CANCELLED says who cancelled and whether the deposit comes back", () => {
    const forfeited = buildEventMessages("CANCELLED", { ...booking, status: "CANCELLED", cancelledBy: "CLIENT", depositStatus: "FORFEITED" });
    expect(forfeited[1].body).toContain("cancelled by Carla");
    expect(forfeited[1].body).toContain("is not refunded");
    const byPhotographer = buildEventMessages("CANCELLED", { ...booking, status: "CANCELLED", cancelledBy: "PHOTOGRAPHER", depositStatus: "REFUNDED" });
    expect(byPhotographer[0].body).toContain("cancelled by Ana");
    expect(byPhotographer[0].body).toContain("refunded in full");
  });
});

describe("reminder selection (AC2)", () => {
  const at = (hoursBeforeStart: number) => new Date(booking.startsAt.getTime() - hoursBeforeStart * H);

  it("due from exactly 24h before the start until the start", () => {
    expect(dueForReminder(booking, at(24))).toBe(true);
    expect(dueForReminder(booking, at(2))).toBe(true);
    expect(dueForReminder(booking, new Date(at(24).getTime() - 1))).toBe(false); // 24h + 1 ms before
    expect(dueForReminder(booking, booking.startsAt)).toBe(false); // started
  });

  it("only confirmed sessions booked at least 24h ahead", () => {
    for (const status of ["PENDING", "CANCELLED", "DECLINED"] as const) {
      expect(dueForReminder({ ...booking, status }, at(2))).toBe(false);
    }
    expect(dueForReminder({ ...booking, createdAt: at(23) }, at(2))).toBe(false); // booked 23h ahead
    expect(dueForReminder({ ...booking, createdAt: at(24) }, at(2))).toBe(true); // booked exactly 24h ahead
  });
});

describe("reminder SMS length (A29)", () => {
  it("a short address is kept whole; the longest allowed address (200 chars) is shortened to fit one SMS", () => {
    expect(reminderSms(booking)).toBe("Lenslink: reminder, photo session with Ana on Sat 5 Dec at 10:00, Parque Ibirapuera.");
    const long = reminderSms({ ...booking, location: "Rua ".padEnd(200, "x") });
    expect(long.length).toBeLessThanOrEqual(SMS_MAX);
    expect(long).toContain("…");
    expect(long.startsWith("Lenslink: reminder, photo session with Ana on Sat 5 Dec at 10:00, Rua")).toBe(true);
  });
});

describe("reminder messages (AC3)", () => {
  it("two emails and one SMS to the client's phone, each with its own dedupe key", () => {
    const msgs = buildReminderMessages(booking);
    expect(msgs.map((m) => [m.recipientId, m.channel, m.to])).toEqual([
      ["carla", "EMAIL", "carla@demo.test"],
      ["ana", "EMAIL", "ana@demo.test"],
      ["carla", "SMS", "+5511987654321"],
    ]);
    expect(msgs[2].subject).toBeNull();
    expect(msgs[2].body).toContain("Parque Ibirapuera");
    expect(new Set(msgs.map((m) => m.dedupeKey)).size).toBe(3);
  });
});
