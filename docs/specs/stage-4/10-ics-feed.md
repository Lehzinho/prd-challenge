# Calendar feed for Google and Apple Calendar

Stage: 4 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 09
Source: PRD §8 ("photographers can sync their bookings with Google Calendar and Apple Calendar"); TRD §4 (`icsToken`), §6 (`/api/calendar/[token]`), §7, §8; ASSUMPTIONS S1, AUTH-PUB, A31

## Behavior
- **One-way sync (S1):** each photographer has a private feed `/api/calendar/<icsToken>` in iCalendar format (RFC 5545). Google ("Other calendars → From URL") and Apple ("File → New Calendar Subscription") subscribe to it; both refresh on their own schedule.
- **Content (A31):** the photographer's `CONFIRMED` sessions (past ones included, so history stays in the calendar). Per event: stable UID, start/end in UTC, summary "Photo session: <client name>", location, the client's note and the booking path. **No phone, no money.** Pending, declined and cancelled sessions are not in the feed (a cancelled one disappears on the next refresh).
- **Token:** 24 random bytes in base64url (192 bits, TRD §8), unique, on `PhotographerProfile`. Created with the profile; existing rows backfilled by the migration. Malformed or unknown token → 404 without detail.
- **Dashboard → "Calendar sync"** (photographer): the feed link with **Copy link**, **Download .ics** (`?download=1`, for the local demo: Google cannot reach `localhost`), short instructions, and **Reset link** (new token; the old link stops working at once).
- Response: `text/calendar; charset=utf-8`, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`. Public route by token (AUTH-PUB); `/api` is already outside `proxy.ts`.

## Acceptance Criteria
- [ ] AC1: The ICS is valid: CRLF line endings, lines folded at 75 octets, text escaped (`\`, `;`, `,`, newline), times in UTC `YYYYMMDDTHHMMSSZ`, one VEVENT per confirmed session. (unit)
- [ ] AC2: Only CONFIRMED sessions; no phone or money in the feed. (unit)
- [ ] AC3: Malformed token rejected without a DB query; unknown token → 404; only the token's photographer's bookings. (unit)
- [ ] AC4: Reset gives a new token and the old one stops working. (unit + DB test `reset.db-test.ts`)
- [ ] AC5: Logged out, the feed link returns the photographer's confirmed session as an event, with the right headers. (E2E)
- [ ] AC6 (negative): A made-up token returns 404. (E2E)

## Open Questions
- [x] A31 logged 2026-11-28 (what is in an event; past sessions kept; no phone).
