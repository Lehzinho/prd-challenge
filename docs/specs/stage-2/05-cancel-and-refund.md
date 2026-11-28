# Cancel a booking and the 48-hour refund rule

Stage: 2 · Status: In Review (check, test:db, build, E2E pass; reviewer READY after fixes) · Depends on: 04
Source: PRD §3 (client cancels own bookings), §6; TRD §3, §4 (transitions), BR7, BR8; ASSUMPTIONS C8, P1, P2, P3, P4, Q-EXP, L10, A25

## Rule (BR7)
| Who | From | When | Deposit |
|---|---|---|---|
| Client | `PENDING` | any time, also after start (Q-EXP) | refunded (P3) |
| Client | `CONFIRMED` | 48h or more before start (exactly 48h counts, P2) | refunded |
| Client | `CONFIRMED` | less than 48h before start, before start | **not refunded** (forfeited, P1) |
| Photographer | `CONFIRMED` | before start | refunded (C8) |
Anything else is refused: `CONFIRMED` after start, terminal statuses, a photographer on a `PENDING` request (that is decline, spec 04), anyone who is not the booking's client or photographer. Status becomes `CANCELLED`, `cancelledBy` is stored. The slot is free again. Server clock, absolute instants.

## Behavior
- `/bookings/[id]`: **Cancel booking** for whoever may cancel. Clicking shows the outcome before confirming (A25). Client: "You get a full refund of R$ X." or "This is less than 48 hours before the session: the deposit of R$ X is not refunded." Photographer: "The client gets a full refund of R$ X." Then **Confirm cancel** / **Keep booking**.
- **What the user saw is binding:** the form sends the status and refund outcome that were shown. If the booking's status changed (e.g. the photographer accepted a pending request) or the outcome changed (the 48h line passed), nothing is written and the user is asked to review again. A stale tab can never forfeit a deposit the screen promised to refund.
- After cancel: status Cancelled, "Cancelled by client/photographer", deposit "refunded" or "not refunded". Stale tab or double click: conditional update on the expected status (BR8) → "This booking changed since you opened it. Please review it again before cancelling."
- Pure `cancelOutcome` in `src/features/bookings/refund.ts`; email to the other party comes with the outbox (spec 08).

## Acceptance Criteria
- [ ] AC1: 48h boundary: exactly 48h → refunded; 48h − 1 ms → forfeited; 48h + 1 ms → refunded. (unit)
- [ ] AC2: Client cancels PENDING within 48h or after start → refunded. (unit)
- [ ] AC3: CONFIRMED after start cannot be cancelled by anyone; terminal statuses refused. (unit)
- [ ] AC4: Photographer cancels CONFIRMED within 48h → refunded; photographer cannot cancel PENDING; strangers refused. (unit)
- [ ] AC5: Conditional write; two cancels at once → one wins; cancel from a stale preview (status or refund outcome changed) is refused. (unit + DB test)
- [ ] AC6: Client books → photographer accepts → client cancels ≥48h ahead → Cancelled, deposit refunded, slot free again. (E2E)

## Open Questions
- [x] A25 logged 2026-11-28 (outcome shown before confirming).
