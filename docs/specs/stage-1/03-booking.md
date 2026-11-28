# Booking request with simulated deposit

Stage: 1 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 02
Source: PRD §4, §6 (deposit); TRD §3, §4 (Booking), §7, §9, BR1, BR2, BR3, BR5, BR6, BR11; ASSUMPTIONS DEV-1, C3, C5, B5, L7, L9, L10, P4, P5, P6, P7, P8, P9, A19–A21

## Main rules
1. **A new booking is `PENDING`** and holds its slot until the photographer answers (DEV-1, BR1).
2. **No double booking:** `PENDING` and `CONFIRMED` bookings of one photographer never overlap. Enforced by a Postgres exclusion constraint, so it holds under concurrency (BR2, L7).
3. **30% deposit, simulated:** total = hourly rate × hours; deposit = 30% of total, integer cents, half up. Rate, total and deposit are copied onto the booking. Insert and fake charge run in one transaction: a declined card or a taken slot leaves no booking and no charge (BR5, BR6, P5, P7, P8, C5).

## Behavior
- Free times on `/photographers/[id]` become links to `/photographers/[id]/book?start=<ISO>&length=<min>`, and exclude `PENDING`/`CONFIRMED` bookings (start and end only, BR11).
- **Book page** (client only, `requireClient`): photographer, date, time, length, total and deposit in R$; cancellation policy; a warning if the session starts within 48h (P4). Form: shoot location (1–200), note (1–500, "type of shoot, number of people"), phone (E.164, spaces/dashes ignored, e.g. `+55 11 98765-4321`), card number, expiry `MM/YY`, CVC. Submit: "Pay R$ X deposit and send request".
- Slot is re-checked on the server (BR3/BR4 + busy). Not bookable → "This time is no longer available."
- Test cards (A20): `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined ("Your card was declined. Nothing was charged."). Card data is never stored or logged; only a fake charge reference is kept.
- Success → `/bookings/[id]`: "Request sent", status Pending, details, deposit paid. Confirmation email comes with the outbox (spec 08).
- `/bookings` lists the client's bookings: upcoming (`PENDING`/`CONFIRMED`, soonest first) and others, with status and deposit.
- Viewing a booking: its client or its photographer only.
- Seed: one `PENDING` request from Carla to Ana and one from Diego to Bruno.

## Acceptance Criteria
- [ ] AC1: Deposit math: 30% of rate × hours, cents, half up; examples in the test. (unit)
- [ ] AC2: Two overlapping `PENDING`/`CONFIRMED` bookings for one photographer cannot both exist, even when inserted at the same time; touching bookings and other photographers are fine; a `DECLINED`/`CANCELLED` booking frees the slot. (DB test, `npm run test:db`)
- [ ] AC3: Service maps the constraint violation to "slot taken" and never charges in that case; a declined card writes nothing. (unit)
- [ ] AC4: A start that is not a free slot for that length is rejected. (unit)
- [ ] AC5: Client books a free slot with the good card, sees "Request sent", and the booking shows as Pending in `/bookings`; the slot is gone from the profile. (E2E main flow)
- [ ] AC6 (negative): Declined card shows the message and creates no booking. (E2E)
- [ ] AC7: Only the booking's client or photographer can view it. (unit on `can.viewBooking`)
- [ ] AC8: Phone, location and note validation. (unit)

## Open Questions
- [x] A19–A23 logged 2026-11-28 (no return to the slot after login, test cards, card fields shape only, /bookings sections, phone format).
