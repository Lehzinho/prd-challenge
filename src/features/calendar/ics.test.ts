import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, foldLine, icsDate } from "./ics";

// Spec 10 AC1, AC2 (RFC 5545, A31).
const now = new Date("2026-12-01T12:00:00Z");
const event = {
  id: "b1",
  startsAt: new Date("2026-12-05T13:00:00Z"),
  endsAt: new Date("2026-12-05T15:00:00Z"),
  location: "Av. Paulista, 1578; São Paulo",
  note: "Headshots, 3 people\nBring props",
  clientName: "Diego Rocha",
};

describe("ICS building blocks", () => {
  it("escapes backslash, semicolon, comma and newlines", () => {
    expect(escapeText("a\\b;c,d\ne")).toBe("a\\\\b\\;c\\,d\\ne");
  });

  it("a lone CR, LF or CRLF in client text cannot start a new line; other control characters are removed", () => {
    expect(escapeText("x\rEND:VEVENT")).toBe("x\\nEND:VEVENT");
    expect(escapeText("a\r\nb\nc")).toBe("a\\nb\\nc");
    expect(escapeText("a\u0000b\u0007c\u007Fd\te")).toBe("abcd\te"); // TAB is allowed
    const injected = buildIcs("Ana", [{ ...event, note: "x\rEND:VEVENT\rBEGIN:VEVENT\rSUMMARY:Free" }], now);
    const lines = injected.replace(/\r\n /g, "").split("\r\n"); // unfold, then real lines
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1); // the text is inside DESCRIPTION, not a new event
    expect(lines.filter((l) => l.startsWith("SUMMARY:"))).toEqual(["SUMMARY:Photo session: Diego Rocha"]);
    expect(injected.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/); // no bare CR or LF anywhere
  });

  it("formats times in UTC", () => {
    expect(icsDate(new Date("2026-12-05T13:00:00.000Z"))).toBe("20261205T130000Z");
  });

  it("folds lines at 75 octets without splitting a UTF-8 character", () => {
    const long = "DESCRIPTION:" + "ã".repeat(60); // ã is 2 bytes
    const folded = foldLine(long);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    for (const [i, l] of lines.entries()) {
      expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
      if (i > 0) expect(l.startsWith(" ")).toBe(true);
    }
    expect(lines.map((l, i) => (i > 0 ? l.slice(1) : l)).join("")).toBe(long); // unfolds back
    expect(foldLine("SHORT:line")).toBe("SHORT:line");
  });
});

describe("buildIcs", () => {
  const ics = buildIcs("Ana Souza", [event], now);

  it("is a VCALENDAR with CRLF endings and one VEVENT per session (AC1)", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(buildIcs("Ana", [event, { ...event, id: "b2" }], now).match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("has a stable UID, UTC start/end, escaped summary/location/description", () => {
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("UID:b1@lenslink");
    expect(unfolded).toContain("DTSTART:20261205T130000Z");
    expect(unfolded).toContain("DTEND:20261205T150000Z");
    expect(unfolded).toContain("SUMMARY:Photo session: Diego Rocha");
    expect(unfolded).toContain("LOCATION:Av. Paulista\\, 1578\\; São Paulo");
    expect(unfolded).toContain("DESCRIPTION:Headshots\\, 3 people\\nBring props\\n\\nBooking: /bookings/b1");
  });

  it("an empty calendar is still valid", () => {
    const empty = buildIcs("Ana", [], now);
    expect(empty).toContain("BEGIN:VCALENDAR");
    expect(empty).not.toContain("BEGIN:VEVENT");
  });
});
