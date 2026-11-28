# ADR 0001 — Bookings are requests: PENDING, then CONFIRMED or DECLINED

Status: Accepted (2026-11-28) · Source: `ASSUMPTIONS.md` DEV-1 / C1, L1, L7, Q-EXP · Specs 03, 04

## Context
The PRD contradicts itself. §4 says "Bookings are confirmed instantly"; §5 says "Photographers review and accept or decline each booking request", and §6 gives decline a consequence (full refund). Both cannot hold.

## Decision
A new booking is a **request** with status `PENDING`. It holds its time slot until the photographer answers: **accept** → `CONFIRMED` (deposit stays paid), **decline** → `DECLINED` (deposit refunded in full). Statuses: `PENDING`, `CONFIRMED`, `DECLINED`, `CANCELLED`, `COMPLETED` (derived, never stored).

- No double booking: a Postgres exclusion constraint (`Booking_no_overlap`) forbids two `PENDING`/`CONFIRMED` bookings of one photographer from overlapping, so it also holds for simultaneous requests. A per-photographer advisory lock keeps two concurrent requests from deadlocking.
- Every transition is a conditional update on the expected status (accept/decline only from `PENDING`; cancel only from the status and refund outcome the user was shown), so a stale tab or double click cannot overwrite a newer state.
- No auto-expiry (TIME-3): after the start time a pending request can no longer be accepted, but can still be declined or cancelled with a full refund (Q-EXP).

```mermaid
stateDiagram-v2
  [*] --> PENDING: client requests a slot, 30% deposit paid (simulated)
  PENDING --> CONFIRMED: photographer accepts (before start)
  PENDING --> DECLINED: photographer declines, full refund
  PENDING --> CANCELLED: client cancels, full refund
  CONFIRMED --> CANCELLED: client ≥48h before start, full refund
  CONFIRMED --> CANCELLED: client <48h before start, deposit kept
  CONFIRMED --> CANCELLED: photographer before start, full refund
  CONFIRMED --> COMPLETED: end time passes (shown, not stored)
```

## Consequences
- The client sees "Request sent", not "Confirmed", after paying; the §4 confirmation email is the "request received" email.
- The photographer's dashboard needs a Requests section; a slot is blocked while a request waits.
- If the client really wanted instant confirmation, the accept step and its emails would go and `PENDING` would be skipped: a contained change in `transitions.ts` and the booking service.
