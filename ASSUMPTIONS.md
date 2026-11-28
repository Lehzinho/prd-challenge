# Assumptions & open questions — Lenslink

Where the PRD was silent, unclear or contradicted itself, a call was made instead of blocking. Each one is listed so it can be challenged. `§` refers to `docs/PRD.md`.

- **Approved:** decided by me (the developer). Build it. All rows were approved on 2026-11-28.
- **Proposed:** not decided yet. Do not build it until it moves to Approved. (None open right now.)

## Constraints I worked under
- 6-hour window starting at the recruiter's email. **Deadline: 2026-11-28, 14:00.** The PRD text says 5 calendar days and about 4 hours of work; the recruiter's window is the one that applies.
- No questions were emailed to the client. They are listed at the end of this file.
- Started from my own pre-built starter (auth, Docker, tooling). See README.

## Deliberate deviations from the PRD

| ID | PRD says | What we do | Why |
|---|---|---|---|
| DEV-1 (C1) | §4: bookings are confirmed instantly. §5: photographer accepts or declines each request. | Request flow: `PENDING`, then `CONFIRMED` or `DECLINED`. | The two cannot both hold. Accept/decline has defined consequences (§5, §6), so it wins. |
| DEV-2 (C2) | §7: anyone with the link sees the client's phone number. Example link `/booking/1234`. | URL carries a long random token. The phone is **not** shown on the public page. | **Privacy.** Sequential IDs let anyone enumerate addresses, and a forwarded link should not expose a phone number. |
| DEV-3 (A3) | §7: anyone with the link can see the booking details, including the address. | Cancelled and declined bookings hide the address on the public page. | Privacy: nobody needs the address of a session that will not happen. |

## Approved

### Scope and flow
| ID | Gap in the PRD | Assumption | Why | Impact if wrong |
|---|---|---|---|---|
| C1 | Instant confirmation vs accept/decline | See DEV-1. A pending booking holds the slot. The client sees "request received". | See DEV-1 | High: state machine, emails, copy and tests change |
| C2 | Public link exposes personal data | See DEV-2. Page is `noindex`, shows no email or payment data and has no actions. The client is told at booking what is exposed. | Privacy | High if the client needs the phone or a numeric URL |
| C3 | Phone is mentioned but never collected | Required at booking, E.164 format, stored on the booking. | Needed for the SMS reminder (see N4) | Medium: may belong on the profile |
| C5 | Card, email and SMS need external services; app must run without extra setup | Adapters. Fake payment with success and decline test cards; no card data stored. Email and SMS are written to a database outbox visible in the demo. No API keys. | Runs locally from the README | High if a real test-mode processor was expected |
| C6 | "Declined are removed" vs visible status | Removed from calendar and upcoming. Row kept as `DECLINED`. | History and status stay visible | Low |
| C7 | Emails on "changed" but no edit feature | No reschedule. "Changed" means a status change. | Reschedule is not described | Medium: large feature |
| C8 | Photographer cancel is in §6, not in §3 | Photographer can cancel own `CONFIRMED` future bookings, full refund. | §6 requires the refund | Low |
| BUILD | Order and scope under time pressure | 1. auth + seed for both roles · 2. profile + availability · 3. booking · 4. accept/decline · 5. cancel + refund rule · 6. dashboard + history · 7. share page · 8. outbox emails + reminder script · 9. reviews · 10. ICS feed | Earlier items must ship; cut from the end | High if the evaluator values a late item more |
| ROLE | Admin | Roles are `CLIENT` and `PHOTOGRAPHER`. No admin. | §3 | None |

### Time
| ID | Gap in the PRD | Assumption | Why | Impact if wrong |
|---|---|---|---|---|
| TIME-1 | No timezone anywhere | One fixed timezone, `America/Sao_Paulo`. No per-user timezone, no DST logic. | Time budget | High for users in other zones |
| TIME-2 | Notice period and booking horizon | No minimum notice and no maximum horizon. A slot only has to be in the future. | Time budget | Last-minute or far-future requests |
| TIME-3 | Unanswered requests | No auto-expiry. Statuses have no `EXPIRED`. | Time budget | Deposit stays held while a request is unanswered |
| TIME-4 | Slot length | 60-minute slots (how this applies to session lengths: see Q-T3). | Time budget | Shorter sessions cannot be booked |

### Lifecycle and money
| ID | Gap in the PRD | Assumption | Why | Impact if wrong |
|---|---|---|---|---|
| L1 | Status list is only "for example" | `PENDING`, `CONFIRMED`, `DECLINED`, `CANCELLED`, `COMPLETED`. Store who cancelled. | Covers §4–§6 | Migration and UI rework |
| L7 | Two clients request the same slot | Overlap check is atomic at database level. The loser gets "slot taken" and is not charged. | Double booking breaks the product | High |
| P1 | Cancel inside 48h | Allowed until the session starts. Deposit forfeited, with a warning first. | §6 speaks of refund, not of blocking | Medium |
| P2 | Exactly 48h | 48h or more before start: full refund. Server clock. | "Up to 48 hours" is inclusive | Money dispute at the boundary |
| P3 | Client cancels a `PENDING` booking inside 48h | Full refund. | Nothing was accepted yet | Money; the literal PRD says no refund |
| P4 | Booking made less than 48h ahead | Allowed; warn before paying that the deposit is non-refundable once confirmed (full refund while pending, P3). The 24h minimum notice first proposed here was dropped by TIME-2. | TIME-2 | Surprise at cancellation |
| P5 | 30% of what | Hourly rate × duration. No taxes, travel or platform fee. | Only price data in the PRD | Wrong charges |
| P7 | Rate changes after booking | Rate, total and deposit are copied onto the booking. | Price must not change afterwards | Retroactive price change |

### Access and accounts
| ID | Gap in the PRD | Assumption | Why | Impact if wrong |
|---|---|---|---|---|
| A1 | Browsing without login | Allowed. Login required to book. | Less friction (MVP goal) | Low |
| A2 | What availability reveals | Free slots only. Never other clients' data or block reasons. | Privacy | Privacy leak |
| A3 | Link expiry, cancelled bookings | No expiry or revoke. Page shows current status. See DEV-3. | Simplicity | A leaked link stays readable |
| A4 | Meaning of "booking details" on the public page | Date, time, address, status, photographer name. No notes, no money, no phone. | Least exposure | Planner may need notes |
| A5 | Who gets the link | Client and photographer see it; the client has a copy button. | §7 | Low |
| A6 | Same email for both roles; role change | Email unique, case-insensitive. Role is fixed. | §3: one role per account | A photographer needs a second email to book |
| A7 | Verification, reset, deletion | All out. Password minimum 8 characters. No login rate limit (known gap). | Not in the PRD | No account recovery |
| A8 | Who can sign up as photographer | Anyone. No moderation. | No admin | Fake profiles cannot be removed |
| A9 | Signup with a taken email | Signup says "An account with this email already exists." Login stays generic. | Hiding it needs email verification, left out by A7 | Emails can be checked for existence via signup |
| A10 | Password length | 8–72 characters. | bcrypt ignores bytes past 72 | Low |
| A11 | User opens the other role's area | Redirect to own role home, no 403 page. | Simpler, no dead end | Low |
| A12 | Demo accounts | ana@ and bruno@ (photographers), carla@ and diego@ (clients), `@demo.test`, password `demo1234`. Later specs extend the same seed. | "Try both roles without extra setup" | Low |
| A13 | Schema change from the starter | New migration on top of `init`. Local databases from before need `npm run db:reset`. | Keeps migration history honest | Old local data is lost |
| A14 | Hourly rate input (spec 02) | R$ 1,00–10.000,00, comma or dot decimals, stored as cents. No thousands separator (`1.000,00` is rejected with an example of the format). | Catches typos; P6 | Very high rates rejected; a typed `1.000` needs retyping |
| A15 | Profile field sizes (spec 02) | Name and city 1–80 characters, bio 1–1000. All required (B1). | Short profile | Low |
| A16 | How far ahead slots are shown (spec 02) | 7 days per page with previous/next week links, no end (TIME-2). Default length = shortest offered. | No horizon limit, page must stay small | Low |
| A17 | Blocked dates in the past (spec 02) | Rejected; today is allowed. | Past blocks have no effect | Low |
| A18 | City filter matching (spec 02) | Exact match on the city text the photographer saved; the filter's options are the distinct saved cities. "São Paulo" and "Sao Paulo" are different cities. | No geo data (B4); a select avoids typos on the client side | Same city spelled two ways appears twice |
| A19 | Logged-out visitor clicks a free time (spec 03) | Goes to login, then to their role home; they pick the time again. No return-to link. | Time budget | One extra click for new clients |
| A20 | Simulated card (spec 03) | `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined, any other well-formed number succeeds. Only a fake charge reference is stored. | C5: demo without keys | Reviewer must read the hint on the form |
| A21 | Card fields (spec 03) | Number 12–19 digits (spaces allowed), expiry `MM/YY` not in the past, CVC 3–4 digits. No Luhn check. | Shape only, it is fake | Low |
| A22 | Client's `/bookings` sections (spec 03) | "Upcoming" = `PENDING`/`CONFIRMED` and not yet ended, soonest first. Everything else (declined, cancelled, ended, and a pending request whose time has passed) is under "Past and cancelled", newest first. | Mirrors D1/D3 on the client side | A stale pending request is less visible |
| A23 | Phone format (spec 03) | Spaces, dashes and parentheses are ignored; then `+`, country code and 8–15 digits in total (E.164). | C3; people type `+55 (11) 98765-4321` | Rare valid numbers outside the range are rejected |
| A24 | Declining a request (spec 04) | One confirm step ("Decline this request? The client gets a full refund."), no reason asked (L5). Accept has no confirm step. | Decline is final and refunds money; accept is the normal path | One extra click |
| A25 | Cancelling (spec 05) | The cancel button first shows whether the deposit will be refunded and the amount (to the photographer: "The client gets a full refund"), then asks to confirm. That preview is binding: if the status or the refund outcome changed before confirming, nothing happens and the user reviews again. A photographer answers a pending request with decline, not cancel. | Money outcome must be clear before acting (P1) | One extra click |
| A26 | Calendar layout (spec 06) | Month grid, Sunday first, one month per page with previous/next. Shows pending and confirmed sessions; pending labelled "Pending". History shows the latest 100. An invalid `?month=` (not `YYYY-MM`, or year 9000+, which breaks date maths) silently shows the current month. | D2; simplest readable calendar | Week view or more history may be expected |
| A27 | "Completed" (spec 06) | A confirmed session whose end has passed is shown as Completed to both sides; the stored status stays `CONFIRMED` (L3). | No scheduler needed | A no-show still shows as Completed (L4) |
| A28 | Share page details (spec 07) | Besides A4's list, the client's name is not shown either (a venue or planner does not need it). No revoke or expiry (A3). Pages are `noindex` and send no referrer. | Least exposure for a link that gets forwarded | Recipient cannot tell whose booking it is from the page alone |
| A29 | Outbox details (spec 08) | Links in messages are app paths (e.g. `/bookings/…`, `/booking/<token>`): there is no public base URL in a local demo. A reminder is due once a confirmed session is 24h away or less (exactly 24h counts) and has not started. The share link appears only in the client's messages. `/outbox` shows the latest 100 messages. The reminder SMS is kept to 160 characters (one SMS); a long address is shortened with "…". | Runs without config; mirrors P2's inclusive boundary | Links need the host added by hand |
| A30 | Reviews on the public profile (spec 09) | Average with one decimal plus count; the latest 20 reviews, newest first; the reviewer's first name only (first word of their name) and month/year. | R1; least exposure for a public page | Full history is not browsable |
| A31 | Calendar feed content (spec 10) | Confirmed sessions only, past ones kept. Each event: client name, location, the note and the booking path; no phone, no money (the feed URL ends up stored by a third-party calendar service). A "Reset link" button replaces the token. | S1; least exposure for a URL held by Google/Apple | Photographer has to open the app for the phone |

The permission matrix is in `docs/TRD.md` §3.

### Profiles, browsing, dashboard, notifications
| ID | Gap in the PRD | Assumption | Why | Impact if wrong |
|---|---|---|---|---|
| B1 | Incomplete profiles | Listed only with all fields, at least one session length and one weekly window. | Avoid dead ends | Low |
| B2 | Search and filters | List sorted by name, filter by city. | Simplest browsing | Low |
| B3 | Portfolio or photos | No images. | Galleries are out of scope; portfolio is not mentioned | Weaker booking conversion |
| B4 | Service area | Free-text address, no geographic check. Photographer can decline. | No geo data in the PRD | Out-of-area requests |
| B5 | "Short note" format | One required free-text note, max 500 characters. Location required, max 200. | §4 | Structured fields need a migration |
| B6 | Client name is shown but not collected | Name collected at signup. | §5 needs it | Low |
| D1 | Pending in the upcoming list | Separate "Requests" section. Upcoming = confirmed, soonest first. | §5 | Low |
| D2 | Calendar type | Month view; confirmed and pending marked differently. No drag or edit. | Simplest calendar | Week view may be expected |
| D3 | History contents | Ended, cancelled and declined bookings, newest first. | §5 | Low |
| D4 | Client side is barely described | "My bookings": upcoming and past, status, cancel, share link. | §3, §6 | Low |
| N1 | Which events send email | Both parties: requested, accepted, declined, cancelled. The "requested" email is also the §4 confirmation email. | §7 | Copy changes |
| N2 | Send failure | Never rolls back the booking; the failure is logged to the server console (the outbox itself could not be written). | The booking matters more | Lost notices, no retry |

### Follow-ups to the decisions above (approved 2026-11-28)
| ID | Gap | Proposal | Why | Impact if wrong |
|---|---|---|---|---|
| Q-T3 | "60-minute slots" vs §3 "session lengths offered" | Start times on a 60-minute grid. Photographer offers any of 60, 120, 180, 240 minutes; client picks one. | Keeps a PRD requirement | If every session is 60 min, the length picker goes away |
| Q-EXP | No auto-expiry: a `PENDING` booking can pass its start time with the deposit held (P1 only allows cancel before start) | After start, accept is blocked. Client may still cancel a `PENDING` booking with full refund; photographer may still decline. It stays in "Requests" marked overdue until then. | No money is trapped, no scheduler | Stale requests linger |
| N4 | SMS reminders (§8) are not in the build order | The reminder script also writes one SMS row to the outbox for the client. A notice next to the phone field says it is used for a text reminder (a notice, not an opt-in checkbox). | Cheap with C5. Without it, SMS is cut and the phone (hidden by DEV-2) has no use. | A required PRD item is missing |
| N3 | Reminder rules | `npm run reminders`, run by hand. Confirmed bookings starting within 24h; once per booking and recipient; none if booked less than 24h ahead. | No scheduler needed | No automatic reminders |
| P6 | Currency and rounding | BRL. Stored as integer cents, shown as `R$` (`Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })`, e.g. R$ 1.234,50). Deposit rounds half up to the cent. | One market, matches TIME-1 | Currency rework |
| N5 | Who sees the outbox | Each logged-in user sees only messages addressed to their account. | It holds personal data | Demo needs two logins to see both sides |
| AUTH-PUB | `CLAUDE.md` requires `getCurrentUser()` on every data access, but some routes are public by design | Exceptions, exactly: signup, login, photographer list and profile with free slots (A1), share page `/booking/[token]`, ICS feed `/api/calendar/[token]`. Each returns only an explicit `select` of public fields. Written into `CLAUDE.md`. | A1, §7, S1 | A public route could leak data; the field list is the guard |

### Remaining gaps (approved 2026-11-28)
| ID | Gap | Proposal | Why | Impact if wrong |
|---|---|---|---|---|
| L3 | How a booking becomes completed | Derived, not stored: `CONFIRMED` and end time passed. | No scheduler | No-shows count as completed |
| L4 | No-show, dispute, shortened session | Out. | Not in the PRD | Cases unhandled |
| L5 | Decline or cancel reason | None. | Not in the PRD | Low |
| L6 | Decline after accepting | Not possible; use cancel. | One path per action | Low |
| L8 | Client with overlapping bookings across photographers | Allowed. | Not forbidden | Low |
| L9 | "One session at a time" | One booking is one slot. No cart, recurrence or multi-day. | §2 | Low |
| L10 | Stale tab, double submit, accept/cancel race | Each transition checks the current status atomically; a repeated submit cannot create a second booking. | Money and data safety | Double charge, revived booking |
| P8 | When the card is charged | At submit; refunded on decline. | §6 | Real processors differ (authorize/capture) |
| P9 | Payment or refund failure | Failed payment: no booking, slot stays free. Simulated refunds always succeed. | No orphan holds | Real retries missing |
| P10 | Forfeited deposit, payouts | Recorded only. No payouts or balance tracking. | §6: balance settled directly | Large if payouts are expected |
| T5 | Windows per day, overnight work | Several non-overlapping ranges per day, on whole hours; none cross midnight. | Simple model | Night events cannot be booked |
| T6 | Travel time between locations | No buffer. | Not in the PRD | Impossible back-to-back sessions |
| T8 | Blocking dates | Whole days only. | §5 says dates | No partial-day block |
| T9 | Blocking or changing hours over existing bookings | Existing bookings unchanged. The warning first planned here was **not built** (see Left out). | A silent cancel would trigger refunds | Photographer must cancel by hand, and is not warned |
| T10 | Profile or session length edits | Existing bookings unchanged. | Same as P7 | Low |
| R1 | Review rules | 1–5 stars, optional text up to 500 characters, one per booking, no edit, delete or reply. Profile shows first name and average. | "Short review" | No moderation |
| S1 | Direction of calendar sync | One-way. Private tokenized ICS feed per photographer, confirmed bookings only, plus `.ics` download for the demo. A hosted calendar service cannot reach `localhost`. | One standard format for Google and Apple | High if two-way sync is meant |
| R2 | Demo data | 2 photographers, 2 clients, bookings in each status including past ones, dates relative to the seed run; credentials in README. | "Try both roles without extra setup" | Reviews and history cannot be shown |
| Q1 | "Fast", "any device" | Responsive Tailwind layout aimed at 360px and up, current browsers, no formal performance target. **Not tested on devices or measured.** | Not measurable as written | Subjective rejection |

## Left out (on purpose)

| What | Why |
|---|---|
| Real card processing, email and SMS delivery | Must run without keys or accounts (C5) |
| Rescheduling | Not described (C7) |
| Per-user timezones, DST, notice and horizon limits, auto-expiry | Time budget (TIME-1 to TIME-3) |
| Email verification, password reset, account deletion, login rate limit | Not in the PRD (A7). Needed for production |
| Profile images | Not in the PRD (B3) |
| Geographic service area | Not in the PRD (B4) |
| Admin tools, in-app chat, studios, photo delivery and galleries | Out of scope in §8 |
| Two-way calendar sync (external events blocking slots) | One-way ICS feed covers Google and Apple (S1) |
| Payouts and balance tracking | §6: balance is settled directly (P10) |
| No-show, disputes, decline/cancel reasons | Not in the PRD (L4, L5) |
| Travel buffer, partial-day blocks, overnight windows | Simple availability model (T5, T6, T8) |
| Review edit, delete, reply and moderation | No admin (R1) |
| Automatic reminder scheduling | Reminders run as a script (N3) |
| Warning when blocking a date or changing hours over existing bookings | Time budget (T9); existing bookings are left unchanged |
| SMS opt-in checkbox | Notice only (N4); SMS is simulated |
| Return to the chosen time after logging in | Time budget (A19) |
| Real HTTP 404 on unknown photographer / foreign booking pages | Known soft-404 (status 200 with the not-found page) caused by group `loading.tsx`; share page and ICS feed do return 404 |
| Device testing, performance measurement, screen-reader pass | Time budget (Q1) |

All ten planned features (BUILD) were built; nothing else was dropped for lack of time.

## Questions I would ask the client
- [ ] Instant confirmation, or photographer accept/decline? (we chose accept/decline, DEV-1)
- [ ] Must the shared link really show the phone and address without login? Is an unguessable URL acceptable? (DEV-2, DEV-3)
- [ ] Which timezones will photographers and clients be in?
- [ ] What happens to a request the photographer never answers? Should it expire?
- [ ] Should there be a minimum notice period or a booking horizon?
- [ ] Is a client cancelling a still-pending request always fully refunded?
- [ ] Which currency and payment processor? Who keeps a forfeited deposit?
- [ ] Are simulated payment, email and SMS acceptable for the demo?
- [ ] Is a one-way calendar feed enough, or must external events block availability?
- [ ] Which session lengths are expected, and is travel time between sessions needed?
- [ ] Which features may be cut if time runs out?
- [ ] Is the deposit 30% of hourly rate × hours only, or are travel fees or other costs included? (P5)
- [ ] Should reviews be public, and does anyone need to moderate or remove them? (R1, A8)
- [ ] Should the calendar sync also block Lenslink slots from the photographer's own Google/Apple events? (S1)
