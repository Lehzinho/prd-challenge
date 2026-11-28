# Outbox emails, SMS and the 24-hour reminder

Stage: 3 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 07
Source: PRD §4 (confirmation email), §7 (email to both parties on created/changed/cancelled; reminder 24h before), §8 (SMS reminders to clients); TRD §4 (OutboxMessage), §7, BR12, BR13; ASSUMPTIONS C5, N1–N5, A29

## Behavior
- Nothing is really sent (C5). Each message is a row in `OutboxMessage`: recipient, booking, channel (`EMAIL`/`SMS`), kind, to (email address or phone), subject, body, `dedupeKey` (unique), createdAt.
- **Events (N1, BR12), email to both parties:** `REQUESTED` (the client's one is the §4 confirmation), `ACCEPTED`, `DECLINED`, `CANCELLED` (says who cancelled and whether the deposit is refunded). Written after the booking change commits; a failure is logged to the server console and never undoes or fails the booking (N2).
- **Reminder (N3, N4, BR13):** `npm run reminders` (also `docker compose exec app npm run reminders`). For each `CONFIRMED` booking starting in the next 24 hours, and booked at least 24 hours before its start: one email to each party and one SMS (at most 160 characters, A29) to the client's phone. Runs any number of times without duplicates (`dedupeKey` = booking + kind + recipient + channel).
- **`/outbox`** (logged in, N5): the user's latest 100 messages (A29), newest first, with channel, to, subject, body and a link to the booking. Header link "Outbox". Empty: "No messages yet."
- No card data, no other people's data beyond what the booking already shows to that recipient.

## Acceptance Criteria
- [ ] AC1: Each event produces exactly one email for the client and one for the photographer, with the right kind, address and content. (unit)
- [ ] AC2: Reminder selection: confirmed, starts within 24h (exactly 24h included, already started excluded), booked ≥24h before start; pending/cancelled excluded. (unit)
- [ ] AC3: Reminder produces 2 emails + 1 SMS to the client phone; running twice writes nothing new. (unit + DB test)
- [ ] AC4: A failing outbox write does not fail the booking action. (unit)
- [ ] AC5: After a client books, the client's outbox has the confirmation and the photographer's has the new request. (E2E)
- [ ] AC6 (negative): A user never sees another user's messages in `/outbox`. (E2E + unit on the query)

## Open Questions
- [x] A29 logged 2026-11-28 (links in messages are relative paths; reminder window).
