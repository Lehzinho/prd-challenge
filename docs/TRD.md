# TRD (lite) — Lenslink, derived from `docs/PRD.md`

> Decisions and their reasons are in `ASSUMPTIONS.md` (repo root). IDs in brackets point there.

## 1. Summary
Lenslink lets clients request a photography session with an independent photographer, who accepts or declines it and runs the schedule from a dashboard. The flow that must work: client picks a free slot, pays a (simulated) 30% deposit, photographer accepts, either side can cancel under the refund rule.

## 2. Roles
| Role | Notes |
|---|---|
| CLIENT | Browses, books, cancels own bookings, reviews |
| PHOTOGRAPHER | Owns a profile and availability; handles bookings received |

One role per account, fixed at signup. No admin. Anonymous visitors can browse and open share links.

## 3. Permission matrix
Lives in `src/lib/permissions.ts` (`can.*`). "Own" is checked by record ownership on the server, not by role alone.

| Action | Anonymous | CLIENT | PHOTOGRAPHER |
|---|---|---|---|
| Open client area (`/bookings`) | → `/login` | ✅ | → `/dashboard` |
| Open photographer area (`/dashboard/*`) | → `/login` | → `/bookings` | ✅ |
| Browse photographers, view profile and free slots | ✅ | ✅ | ✅ |
| Create booking | ❌ | ✅ | ❌ |
| View booking in app | ❌ | own | own received |
| View share page (valid token) | ✅ limited fields | ✅ limited fields | ✅ limited fields |
| Accept / decline | ❌ | ❌ | own, `PENDING` (accept before start) |
| Cancel | ❌ | own, `PENDING` or `CONFIRMED`, before start (`PENDING` after start) | own, `CONFIRMED`, before start |
| Edit profile and availability | ❌ | ❌ | own |
| Review | ❌ | own, completed, once | ❌ |
| Read outbox | ❌ | own messages | own messages |
| ICS feed (valid token) | token holder | token holder | token holder |
| Reset own calendar link (spec 10) | ❌ | ❌ | own (`can.editSchedule`) |

## 4. Data model
Money is integer cents in BRL, shown as `R$` (P6). Instants are stored in UTC and shown in `America/Sao_Paulo`, treated as a fixed UTC−03:00 offset (TIME-1). Weekdays, minutes of day and blocked dates are São Paulo local values.

| Entity | Fields (required unless marked `?`) | Notes |
|---|---|---|
| User | email (unique, stored lowercase), name, passwordHash, role | A6, B6 |
| PhotographerProfile | userId (unique), bio, city, hourlyRateCents, sessionLengths (int[] minutes), icsToken (unique, 32-char base64url; backfilled by migration `ics_token`) | 1–1 with a photographer |
| AvailabilityRule | photographerId, weekday 0–6, startMinute, endMinute | Weekly windows (T5) |
| BlockedDate | photographerId, date | Unique per photographer and date (T8) |
| Booking | clientId, photographerId, startsAt, endsAt, location (≤200), note (≤500), clientPhone (E.164), status, cancelledBy?, hourlyRateCents, totalCents, depositCents, depositStatus, paymentRef (fake charge id), shareToken (unique) | Price snapshot (P7). No card data (C5) |
| Review | bookingId (unique), rating 1–5 (CHECK), text? (≤500), createdAt | R1, A30. Cascades with booking |
| OutboxMessage | recipientId, bookingId, channel (EMAIL, SMS), kind (REQUESTED, ACCEPTED, DECLINED, CANCELLED, REMINDER), to, subject?, body, dedupeKey (unique), createdAt | Stands in for email and SMS. Cascades with booking and user |

`photographerId`, `clientId` and `recipientId` reference `User.id`. Enums: `Role { CLIENT PHOTOGRAPHER }`, `BookingStatus { PENDING CONFIRMED DECLINED CANCELLED COMPLETED }`, `DepositStatus { PAID REFUNDED FORFEITED }`. The starter's `ADMIN`, `MEMBER`, `Task` and `TaskStatus` are removed.

`COMPLETED`: computed on read (`CONFIRMED` and `endsAt` in the past). The value is never written (L3).

### Status transitions
| From | To | Who | Deposit |
|---|---|---|---|
| (new) | PENDING | client, payment succeeds | PAID |
| PENDING | CONFIRMED | photographer | PAID |
| PENDING | DECLINED | photographer | REFUNDED |
| PENDING | CANCELLED | client | REFUNDED |
| CONFIRMED | CANCELLED | client, 48h or more before start | REFUNDED |
| CONFIRMED | CANCELLED | client, less than 48h, before start | FORFEITED |
| CONFIRMED | CANCELLED | photographer, before start | REFUNDED |
| CONFIRMED | COMPLETED | time (derived) | PAID |

No other transition is allowed. `DECLINED` and `CANCELLED` are final.

## 5. Business rules
Test files are planned names; each spec confirms them.

| ID | Rule | Enforced in | Test |
|---|---|---|---|
| BR1 | A new booking starts `PENDING` and holds its slot | `features/bookings/service.ts` | bookings unit, E2E |
| BR2 | `PENDING` and `CONFIRMED` bookings of one photographer never overlap | DB exclusion constraint `Booking_no_overlap` | `src/features/bookings/overlap.db-test.ts` (`npm run test:db`) |
| BR3 | A slot is free when it is in the future, inside a weekly window, not on a blocked date and not overlapping (BR2). No notice or horizon limit | `features/availability/slots.ts` (pure) | slots unit |
| BR4 | Starts on a 60-minute grid; length is one the photographer offers; the session fits inside one window | same | slots unit |
| BR5 | total = hourly rate × hours; deposit = 30% (round half up); both copied onto the booking | `features/bookings/pricing.ts` (pure) | pricing unit |
| BR6 | Payment declined, or slot taken: no booking is left behind and nothing is charged | bookings service | bookings test |
| BR7 | Refund follows the transition table; exactly 48h counts as refundable | `features/bookings/refund.ts` (pure) | refund unit, boundaries |
| BR8 | A transition applies only if the status is still the expected one | bookings service (conditional update) | bookings test |
| BR9 | Only profiles with all fields, a session length and a weekly window are listed | `features/profiles/service.ts` | profiles test |
| BR10 | Public page returns only photographer name, date, time, address, status. Never phone, email, notes or money. No address when cancelled or declined | share query with explicit `select` | share unit, E2E negative |
| BR11 | Availability never exposes other bookings' data | availability service returns slots only | availability test |
| BR12 | Requested, accepted, declined and cancelled each write an outbox email to both parties; a failure never rolls back the booking | `features/notifications/service.ts`, called after commit | `notifications/*.test.ts`, bookings `service.test.ts` |
| BR13 | Reminders: confirmed, starting within 24h, booked at least 24h ahead, once per booking, recipient and channel | `scripts/send-reminders.ts` → `runReminders` + `dedupeKey` | `messages.test.ts`, `reminders.db-test.ts` |
| BR14 | One review per completed booking, by its client | `features/reviews/{rules,service}.ts` + unique `bookingId` + DB CHECK rating 1–5 | `reviews/reviews.test.ts`, `reviews/service.test.ts`, `e2e/reviews.spec.ts` |
| BR15 | Email unique ignoring case; password at least 8 characters; role cannot change | auth schema and service | auth unit |

## 6. Screens / routes
| Route | Purpose | Access |
|---|---|---|
| `/signup`, `/login` | Create account with role, sign in | public |
| `/photographers` | List, city filter | public |
| `/photographers/[id]` | Profile, free slots, reviews | public |
| `/photographers/[id]/book` | Location, note, phone, fake card, confirmation | CLIENT |
| `/bookings` | My bookings (list); cancel, share link and review are on `/bookings/[id]` | CLIENT |
| `/dashboard` | Requests, upcoming, month calendar, history | PHOTOGRAPHER |
| `/dashboard/profile`, `/dashboard/availability` | Profile; weekly hours and blocked dates | PHOTOGRAPHER |
| `/booking/[token]` | Share page, `noindex`, read only | public with token |
| `/outbox` | Simulated email and SMS | logged in, own messages |
| `/api/calendar/[token]` | ICS feed | public with token |

`src/proxy.ts` allows `/`, `/login`, `/signup` and `/photographers*`; each other public route above is added by the spec that creates it. Pages under a public prefix that need a role (e.g. `/photographers/[id]/book`) check it themselves. Login and signup send users to their role home (`roleHome` in `src/lib/permissions.ts`).

## 7. Integrations
No external calls, no API keys (C5).
- **Payment:** `PaymentGateway` interface, fake implementation. One test card succeeds and one is declined. Card input is never stored or logged.
- **Email / SMS:** plain functions write `OutboxMessage` rows: `notifyBookingEvent` after each booking change, `runReminders` from `npm run reminders` (Prisma client passed in, so the script runs outside Next). Nothing is sent.
- **Calendar:** ICS text generated by the app; no Google or Apple API.

## 8. Non-functional
- Runs with `docker compose up --build`, seeded with demo accounts for both roles.
- Auth: httpOnly signed cookie, bcrypt, server-side checks on private data.
- Share and ICS tokens: at least 128 random bits from `crypto`.
- Labels, keyboard use, visible errors; loading, error, empty and success states. Responsive from 360px.

## 9. Decisions
| Decision | Alternatives | Why |
|---|---|---|
| Request flow | Instant confirmation | DEV-1 |
| Postgres exclusion constraint (`btree_gist`, half-open range, only `PENDING` and `CONFIRMED`), added in a raw SQL migration | Check then insert; serializable transaction | The database guarantees BR2 under concurrency. Prisma cannot declare it in the schema |
| Booking insert and fake charge in one transaction: per-photographer advisory lock, insert first, charge second, roll back on decline | Charge first | A slot conflict is found before any charge. The lock avoids a deadlock between two concurrent requests (insert vs `paymentRef` update). A real gateway would need a different design |
| `Booking_valid_range` CHECK (`endsAt > startsAt`) next to the exclusion constraint | App check only | A zero or negative range never overlaps anything, so it would slip past BR2 |
| Slots computed on request | Stored slot rows | No sync problem when availability changes |
| Fixed UTC−03:00 conversion in one helper | Timezone library | TIME-1; Brazil has had no DST since 2019. No new dependency |
| Reminder as a script | Cron or queue | Runs locally with no extra service |

## 10. Open items
None at TRD level: every row in `ASSUMPTIONS.md` is approved (2026-11-28). Public routes without `getCurrentUser()` are limited to the AUTH-PUB list. New gaps found while writing a spec go to that spec's Open Questions first.
