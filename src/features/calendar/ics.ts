// Spec 10: iCalendar (RFC 5545) text for a photographer's confirmed sessions. Pure, no DB.

export type IcsEvent = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  location: string;
  note: string;
  clientName: string;
};

/**
 * RFC 5545 §3.3.11: escape backslash, semicolon, comma; every line break (CRLF, lone CR, lone LF) becomes
 * a literal "\n"; other control characters are removed. Client-written text (name, location, note) can
 * therefore never start a new property or event in the photographer's feed.
 */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "");
}

/** RFC 5545 §3.1: lines longer than 75 octets are folded (CRLF + one space). Never splits a UTF-8 character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (size + n > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** `20261205T130000Z`. */
export function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** A31: summary, location, note and booking path only; no phone, no money. */
export function buildIcs(photographerName: string, events: IcsEvent[], now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lenslink//Bookings//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(`Lenslink – ${photographerName}`)}`,
    "X-WR-TIMEZONE:America/Sao_Paulo",
    // Refresh hint for Apple/Outlook subscriptions (Google uses its own schedule).
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@lenslink`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(e.startsAt)}`,
      `DTEND:${icsDate(e.endsAt)}`,
      `SUMMARY:${escapeText(`Photo session: ${e.clientName}`)}`,
      `LOCATION:${escapeText(e.location)}`,
      `DESCRIPTION:${escapeText(`${e.note}\n\nBooking: /bookings/${e.id}`)}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
