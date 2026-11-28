# ADR 0002 — Share links use a random token and do not show the phone

Status: Accepted (2026-11-28) · Source: `ASSUMPTIONS.md` DEV-2 / C2, DEV-3, A3, A4, A28 · Spec 07

## Context
PRD §7: "Each booking gets a shareable link (for example /booking/1234) … Anyone with the link can see the booking details, including the shoot address, date, time, and the client's phone number, without logging in."

Taken literally, a sequential id lets anyone walk `/booking/1`, `/booking/2`, … and collect home addresses and phone numbers. A link that gets forwarded to a venue or a group chat should not carry the client's phone.

## Decision (a deliberate deviation from the PRD, for privacy)
- The URL is `/booking/<token>`: 24 random bytes in base64url (192 bits), created with the booking. Anything not shaped like a token is rejected before the database is queried; unknown tokens get a real 404.
- The page shows photographer name, date, time, length, address and status. It does **not** show the client's phone, email or name, the note, or any money.
- Cancelled and declined bookings hide the address too.
- The page is `noindex` and sends no referrer; it needs no login and has no actions.
- The client is told on the booking form what the link exposes. Client and photographer see the link with a copy button.

## Consequences
- A venue or planner cannot call the client from the shared page; they get the phone from the client.
- No expiry or revoke (A3): a leaked link stays readable for as long as the booking exists.
- If the client insists on the phone being public, it is a one-field change in `src/features/share/view.ts` plus its `select`.
