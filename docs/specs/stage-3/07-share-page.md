# Shareable booking link

Stage: 3 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 06
Source: PRD §7 (shareable link, no login); TRD §6 (`/booking/[token]`), §8 (token ≥128 bits), BR10; ASSUMPTIONS DEV-2, DEV-3, C2, A3, A4, A5, AUTH-PUB, A28

## Behavior
- **`/booking/[token]`** (public, no login, AUTH-PUB): photographer name, date, time (São Paulo), length, shoot address and status (with "Completed" derived, A27). Read only, no actions.
- **Never shown** (DEV-2, A4): client phone, client email, client name, note, money, ids. **Cancelled or declined:** the address is hidden too (DEV-3), with "This session was cancelled" / "declined".
- Unknown or malformed token → 404, same page as any missing page (no hint whether it existed).
- Not indexed and no referrer leak: `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` on `/booking/*`, plus a `robots` meta.
- Token: the booking's `shareToken`, 24 random bytes in base64url (192 bits, TRD §8), created with the booking (spec 03).
- **Getting the link (A5):** the booking page shows it to its client and its photographer with a **Copy link** button. The booking form tells the client before paying what the link exposes (C2).
- `src/proxy.ts`: `/booking/` prefix is public. `/bookings` stays private (different path).

## Acceptance Criteria
- [ ] AC1: The public view contains only photographer name, start, end, address, status; no phone, email, client name, note or money. (unit on `toPublicView` + service `select`)
- [ ] AC2: Cancelled and declined bookings hide the address. (unit)
- [ ] AC3: Malformed tokens are rejected without a DB query; unknown tokens → null (404). (unit)
- [ ] AC4: Logged out, the copied link shows the booking details and no phone; `/bookings` still redirects to login. (E2E)
- [ ] AC5 (negative): A made-up token shows the 404 page. (E2E)
- [ ] AC6: `/booking/*` responses carry `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer`. (E2E)

## Open Questions
- [x] A28 logged 2026-11-28 (client name hidden too; no revoke).
