# Photographer accepts or declines a request

Stage: 2 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 03
Source: PRD §5 ("review and accept or decline each booking request"), §6 (decline → full refund); TRD §3, §4 (transitions), BR7, BR8; ASSUMPTIONS DEV-1, C6, L6, L10, Q-EXP, A24

## Behavior
- **`/dashboard` → "Requests"** (photographer): own `PENDING` bookings, soonest first, with client name, date, time, length, location, note, deposit. Buttons **Accept** and **Decline** (decline asks "Decline this request? The client gets a full refund." via a second confirm button). Empty: "No requests waiting."
- Same buttons on `/bookings/[id]` when the photographer views a `PENDING` booking.
- **Accept:** `PENDING` → `CONFIRMED`; deposit stays `PAID`. Only before the session starts (Q-EXP); after start the button is not shown and the server refuses.
- **Decline:** `PENDING` → `DECLINED`; deposit `REFUNDED` (simulated, C5). Allowed until the client cancels (Q-EXP). The slot is free again (BR2 holds only for `PENDING`/`CONFIRMED`). Declined requests leave Requests and the calendar but stay in history (C6).
- **No other transition here:** a `CONFIRMED` booking cannot be declined (L6, use cancel in spec 05).
- **Stale tab / double click (BR8, L10):** the update only applies if the row is still `PENDING` and belongs to the photographer; otherwise "This request was already answered or cancelled." and nothing changes.
- Client sees the new status and deposit state on `/bookings` and `/bookings/[id]`. Email to the client comes with the outbox (spec 08).

## Rules and permissions
Pure `respondTransition(booking, action, now)` in `src/features/bookings/transitions.ts` returns the next `{status, depositStatus}` or an error. `can.respondToBooking`: photographer who owns the booking. Conditional `updateMany` with `status: "PENDING"` in the WHERE.

## Acceptance Criteria
- [ ] AC1: Accept turns PENDING into CONFIRMED with deposit PAID; decline into DECLINED with deposit REFUNDED. (unit)
- [ ] AC2: Accept after the start is refused; decline after the start is allowed. (unit)
- [ ] AC3: Only PENDING can be answered; CONFIRMED/DECLINED/CANCELLED are refused. (unit)
- [ ] AC4: Another photographer or a client cannot answer. (unit)
- [ ] AC5: If the row changed in between (count 0), the service reports "already answered" and writes nothing else. (unit)
- [ ] AC6: Client books → photographer accepts on the dashboard → client sees Confirmed. (E2E, the final main flow)
- [ ] AC7 (negative): Photographer declines → client sees Declined and deposit refunded; the slot is offered again. (E2E)

## Open Questions
- [x] A24 logged 2026-11-28 (decline confirm step, no reason).
