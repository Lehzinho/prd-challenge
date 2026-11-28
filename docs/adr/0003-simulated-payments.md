# ADR 0003 — Payments, email and SMS are simulated

Status: Accepted (2026-11-28) · Source: `ASSUMPTIONS.md` C5, P5–P9, A20, A21, N1–N5 · Specs 03, 05, 08

## Context
PRD §6 asks for a 30% card deposit and refunds; §7–§8 ask for emails and SMS reminders. PRD §1 also says anyone must run the app locally from the README and try both roles "without extra setup". A real payment processor, email or SMS provider needs accounts and API keys.

## Decision
- **Payment:** a `PaymentGateway` interface with one fake implementation (`src/features/bookings/payment.ts`). Card `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined, any other well-formed number succeeds. Card details are never stored or logged; only a fake charge reference is kept.
- **Money rules are real:** deposit = 30% of hourly rate × hours, integer cents, half up (BRL). Rate, total and deposit are copied onto the booking. Insert and charge run in one transaction: the slot is reserved first, then the card is charged, and a decline rolls the booking back. Refunds are recorded as a deposit status (`REFUNDED` / `FORFEITED`).
- **Email and SMS:** every message is a row in an `OutboxMessage` table, shown to its recipient at `/outbox`. Both parties get an email on request, accept, decline and cancel. `npm run reminders` writes the 24-hour reminder (email to both, SMS to the client) and never writes the same one twice.

## Consequences
- The demo runs with no keys and no network calls; the rules (30%, 48 hours, who gets refunded) are tested for real.
- Nothing is actually charged, refunded, emailed or texted. Reminders run when the script is run, not on a schedule.
- With a real gateway the design must change: today a charge could succeed and the commit still fail. A real integration would use authorize/capture, idempotency keys and webhook-confirmed refunds, and a real email/SMS provider would need retries.
