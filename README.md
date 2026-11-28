# Lenslink

> Clients book an independent photographer for a session; photographers accept or decline requests and run their schedule from one dashboard. Built for the LowCode dev challenge from `docs/PRD.md`.

**Video walkthrough:** https://youtu.be/neNMCAIAZfA

## Quick start (one command)

**Prerequisites:** Docker with Docker Compose, and ports **3010** (app) and **5440** (Postgres) free on your machine.

```bash
docker compose up --build
# open http://localhost:3010
```

The app container applies the migrations, runs the seed and starts the server. No `.env` and no API keys are needed for Docker (defaults are in `docker-compose.yml`).

### Demo accounts (seeded)

| Role | Email | Password |
|---|---|---|
| Photographer | ana@demo.test | demo1234 |
| Photographer | bruno@demo.test | demo1234 |
| Client | carla@demo.test | demo1234 |
| Client | diego@demo.test | demo1234 |

You can also sign up at `/signup` and pick a role.

**Seed:** 4 demo users, profiles and weekly hours for Ana (São Paulo) and Bruno (Rio), and bookings in every status (pending requests, a confirmed upcoming session, completed sessions with and without a review, cancelled, declined, and one confirmed session ~20 h ahead for the reminder demo). Dates are relative to the first seed run.

### Test cards (payments are simulated)

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | succeeds |
| `4000 0000 0000 0002` | declined ("Your card was declined. Nothing was charged.") |

Any expiry in the future (`MM/YY`) and any 3–4 digit CVC. Nothing is charged and card details are never stored.

### Environment

| Variable | Used by | Default / example | Notes |
|---|---|---|---|
| `DATABASE_URL` | app, Prisma, seed, scripts, DB tests | Docker: `postgresql://app:app@db:5432/app?schema=public` · local: `postgresql://app:app@localhost:5440/app?schema=public` (`.env.example`) | Postgres 16 |
| `SESSION_SECRET` | session cookie (jose) | Docker: built-in dev value · local: set in `.env` | At least 32 characters |
| `E2E_BASE_URL` | Playwright (optional) | `http://localhost:3010` | Point E2E at an already running server |

### Run without Docker (development)

```bash
cp .env.example .env
npm install
docker compose up -d db        # Postgres on localhost:5440
npm run db:migrate && npm run db:seed
npm run dev                    # http://localhost:3010
```

| Command | What it does |
|---|---|
| `npm run check` | typecheck + lint + unit tests (Vitest) |
| `npm run test:db` | tests against the real Postgres (constraints, races, reminders) |
| `npm run build && npm run test:e2e` | Playwright end-to-end tests; they delete the bookings, users and reviews they create |
| `npm run reminders` | writes due 24-hour reminders to the outbox (also `docker compose exec app npm run reminders`) |
| `npm run db:reset` | drops, re-migrates and re-seeds the local database |

Latest results (2026-11-28, local): `check` 158 unit tests, `test:db` 21 tests, 14 Playwright tests, all passing.

### Troubleshooting

- **Port 3010 or 5440 already in use:** stop whatever holds it (another `next dev`, another Postgres), or change the host side of the port mapping in `docker-compose.yml`.
- **Database created before the final schema, or stale demo data:** `docker compose down -v` (deletes the volume) and `docker compose up --build` again. Locally: `npm run db:reset`.
- **Reminder demo prints "0 due":** the seeded session is about 20 h after the *first* seed; reset the database to re-create it.
- **First `docker compose up --build` is slow:** the image copies the full `node_modules` (migrations and the seed run at container start). On the machine used for the clean-clone check, a rebuild took about 14 minutes, most of it Docker exporting and unpacking layers. It is not hung while the log shows `exporting` / `unpacking`.
- **Windows, `prisma generate` fails with `EPERM … query_engine-windows.dll.node`:** a running `next dev` holds the engine file. Stop the dev server, run `npx prisma generate`, start it again.

---

## 1. The problem

Clients (portraits, family, events, small business) need to find a photographer, see when they are free, and book a session online with a deposit. Photographers need one place to answer requests, see their schedule as a list and a calendar, set their hours, and keep history, instead of texts and spreadsheets. Bookings move through clear statuses with a fixed refund rule (48 hours), both sides are notified, and a booking can be shared with a venue or family by link.

### Booking flow

```mermaid
sequenceDiagram
  actor C as Client
  participant A as Lenslink
  actor P as Photographer
  C->>A: open profile, pick a free time
  C->>A: location, note, phone, test card
  A->>A: re-check slot, insert PENDING (DB blocks overlaps), charge 30% (fake)
  A-->>C: "Request sent" + email (outbox)
  A-->>P: "New booking request" email (outbox)
  P->>A: Accept (or Decline → full refund)
  A-->>C: "accepted" email, status Confirmed
  Note over C,P: Cancel: client ≥48 h → full refund, <48 h → deposit kept;<br/>photographer → full refund
  A-->>C: 24 h reminder email + SMS (npm run reminders)
```

Status rules and why the flow is request-based: `docs/adr/0001-request-flow.md`.

### PRD coverage

Done = built as the PRD asks. Partial = built with a documented deviation or simulation. Cut = not built.

| PRD | Requirement | Status | Spec | Tests |
|---|---|---|---|---|
| §3 | Two roles, email + password, one role per account, no admin | Done | 01 | `src/features/auth/*.test.ts`, `src/lib/permissions.test.ts`, `e2e/auth.spec.ts` |
| §3 | Client: browse photographers, view profile and availability | Done | 02 | `availability/slots.test.ts`, `profiles/*.test.ts`, `e2e/profiles.spec.ts` |
| §3 | Photographer: profile (name, bio, city, hourly rate, session lengths), availability | Done | 02 | `profiles/schema.test.ts`, `availability/service.test.ts`, `e2e/profiles.spec.ts` |
| §4 | Pick date and time, enter location and note, submit | Done | 03 | `bookings/schema.test.ts`, `bookings/service.test.ts`, `e2e/booking.spec.ts` |
| §4 | "Bookings are confirmed instantly" | Partial: request flow instead (contradicts §5) | 03, 04 | `bookings/transitions.test.ts`, `e2e/booking.spec.ts` · ADR 0001 |
| §4 | Confirmation screen and confirmation email | Partial: screen done; email simulated (outbox) | 03, 08 | `e2e/booking.spec.ts`, `notifications/messages.test.ts` |
| §4 | Several bookings per client; one client and one photographer per booking | Done | 03 | `bookings/overlap.db-test.ts` |
| §5 | Upcoming list sorted by date with client, date, time, location, notes | Done | 06 | `bookings/dashboard.test.ts`, `e2e/booking.spec.ts` |
| §5 | Calendar view of the same bookings | Done (month grid) | 06 | `bookings/dashboard.test.ts`, `e2e/booking.spec.ts` |
| §5 | Accept or decline each request; declined removed, client told | Done (client told by simulated email) | 04, 08 | `bookings/transitions.test.ts`, `bookings/respond-race.db-test.ts`, `e2e/booking.spec.ts` |
| §5 | Weekly availability and blocked dates | Done | 02 | `availability/*.test.ts`, `e2e/profiles.spec.ts` |
| §5 | History of past bookings | Done | 06 | `bookings/dashboard.test.ts`, `e2e/booking.spec.ts` |
| §6 | 30% deposit by card at booking | Partial: simulated card, real 30% math | 03 | `bookings/pricing.test.ts`, `bookings/create-race.db-test.ts` · ADR 0003 |
| §6 | Cancel ≥48 h full refund, <48 h no refund; photographer cancel/decline full refund | Done (refunds recorded, not paid out) | 04, 05 | `bookings/refund.test.ts`, `bookings/service.test.ts`, `e2e/booking.spec.ts` |
| §6 | Both sides see the current status (upcoming, completed, cancelled) | Done ("Completed" derived) | 06 | `bookings/dashboard.test.ts` |
| §7 | Shareable link, no login | Partial: random token and no phone (privacy) | 07 | `share/*.test.ts`, `e2e/share.spec.ts` · ADR 0002 |
| §7 | Email to both parties on created / changed / cancelled | Partial: simulated (outbox); "changed" = accept/decline | 08 | `notifications/*.test.ts`, `e2e/booking.spec.ts` |
| §7 | Reminder 24 h before | Partial: simulated, run by hand (`npm run reminders`) | 08 | `notifications/messages.test.ts`, `notifications/reminders.db-test.ts` |
| §8 | Sync with Google Calendar and Apple Calendar | Partial: one-way ICS feed (subscribe), no two-way sync | 10 | `calendar/*.test.ts`, `calendar/reset.db-test.ts`, `e2e/calendar.spec.ts` |
| §8 | SMS reminders to clients | Partial: simulated (outbox row) | 08 | `notifications/messages.test.ts`, `notifications/reminders.db-test.ts` |
| §8 | Star rating and short review after a completed session | Done | 09 | `reviews/*.test.ts`, `reviews/reviews.db-test.ts`, `e2e/reviews.spec.ts` |
| §8 | "Feel fast and work on any device" | Partial: responsive layout, not measured or tested on devices | – | none |
| §8 | Out of scope: admin, chat, studios, photo delivery/galleries | Not built (as the PRD says) | – | – |

Every decision behind "Partial" is in `ASSUMPTIONS.md`; specs are in `docs/specs/stage-N/`.

## 2. How I worked (spec-driven)

PRD → `ASSUMPTIONS.md` (every gap with an assumption and its impact, approved by me before building) → `docs/TRD.md` (roles, permission matrix, data model, business rules) → one short spec per feature in `docs/specs/stage-N/` → `implementation.md` as the AI's entry point → implement → tests → review agents → my review → my commit.

The build order was decided up front and doubled as the cut order (cut from the end): auth + seed, profile + availability, booking, accept/decline, cancel + refund, dashboard, share page, outbox + reminders, reviews, ICS feed. All ten were built.

## 3. Architecture

```
Browser ──> Next.js 16 (server components + server actions)
              ├─ proxy.ts            optimistic redirect (cookie only)
              ├─ lib/dal.ts          real auth check on every private data access
              ├─ lib/permissions.ts  pure permission matrix (can.*)
              ├─ features/*/         schema (Zod) → service (rules + permissions + DB) → actions
              ├─ api/calendar/[token] ICS feed (route handler)
              └─ Prisma ──> PostgreSQL 16 (exclusion constraint against double booking)
scripts/send-reminders.ts ──> same rules, own Prisma client
```

- **Folders:** `src/app` routes · `src/features/<x>` slices (auth, profiles, availability, bookings, share, notifications, reviews, calendar) · `src/lib` session, DAL, permissions, time (fixed UTC−3), money (BRL cents) · `prisma/` schema, migrations, seed · `docs/` PRD, TRD, specs, ADRs.
- **Data model:** `docs/TRD.md` §4 and `prisma/schema.prisma`.
- **Public routes by design** (no session; explicit field lists): login, signup, photographer list and profile, `/booking/[token]`, `/api/calendar/[token]`.

## 4. Stack and technical decisions

| Decision | Alternatives | Why |
|---|---|---|
| Next.js 16 server actions, no separate API | Express/REST API | one deployable, typed end to end, enough for this scope |
| Postgres + Prisma | SQLite, Drizzle | relational data and migrations; Postgres also gives the exclusion constraint |
| Own session (jose cookie + DAL) | Auth.js | credentials-only login, fewer moving parts to explain |
| Permissions as pure functions | checks scattered in pages | one matrix, unit-tested, mirrors the TRD |
| Double booking blocked by a DB exclusion constraint + per-photographer advisory lock | check-then-insert in code | holds under concurrent requests (tested with simultaneous inserts) |
| Request flow (PENDING → CONFIRMED/DECLINED) | instant confirmation | PRD §4 and §5 contradict; ADR 0001 |
| Share link by random token, phone hidden | `/booking/1234` with phone | privacy; ADR 0002 |
| Fake payment gateway + email/SMS outbox | Stripe test mode, real providers | runs with no keys; ADR 0003 |
| One fixed timezone (America/Sao_Paulo, UTC−3, no DST) | per-user timezones | time budget (TIME-1) |
| Filters and pages in the URL (city, length, week, month) | client state | shareable, survives reload, no extra library |

Business rules with where they are enforced and tested: `docs/TRD.md` §5.

## 5. What works

- Sign up / log in as client or photographer; each role only reaches its own area.
- Photographer profile, weekly hours, blocked dates; public list (city filter) and profile with free times.
- Booking request with a 30% simulated deposit; no double booking, even for simultaneous requests.
- Accept / decline; cancel with the 48-hour rule, with the refund outcome shown before confirming.
- Photographer dashboard: requests, upcoming list, month calendar, history; "Completed" shown on both sides.
- Share page by private link, logged out.
- Outbox of simulated emails/SMS for every event and the 24-hour reminder script.
- Reviews (1–5 stars, short text) after completed sessions, shown on the public profile.
- Private ICS calendar feed with copy, download and reset.

## 6. What doesn't work or is simulated

- **Simulated:** card payment and refunds (fake gateway, test cards), emails and SMS (rows in `/outbox`, nothing is sent). Forfeited deposits and the balance are recorded only; no payouts.
- **Reminders are not scheduled:** they are written when `npm run reminders` is run.
- **Calendar sync is one-way:** a subscription feed. Bookings appear in Google/Apple; Google/Apple events do not block Lenslink slots. A calendar service on the internet cannot reach `localhost`, so locally use "Download .ics".
- **Soft 404:** `/photographers/<unknown id>` and `/bookings/<someone else's id>` show the not-found page but answer HTTP 200 (the route groups' `loading.tsx` starts streaming before `notFound()`). The share page and the ICS feed return a real 404.
- **Not built:** rescheduling, auto-expiry of unanswered requests, minimum notice / booking horizon, per-user timezones, email verification, password reset, account deletion, login rate limiting, profile photos, travel buffer between sessions, partial-day blocks, review moderation, admin tools. Full list with reasons: `ASSUMPTIONS.md` → "Left out".
- **Not verified:** performance targets and behaviour on real phones (layout is responsive Tailwind, but untested on devices); a screen-reader pass.

## 7. How I used AI

- **Tool:** Claude Code. The main session ran on Sonnet 5.5 for the first two steps (PRD gap analysis; ASSUMPTIONS + TRD) and on Opus 5.5 from then on (switched with `/model`). The review agents' model is not shown in the session, so I don't state it. Full session exports, unedited: `ai-sessions/`.
- **Rules for the AI:** `CLAUDE.md`: work from `implementation.md` spec by spec; every private data access through `getCurrentUser()`; permissions only in `permissions.ts`; no dependency without a reason; tests from acceptance criteria; never commit or push (I commit).
- **Process:** the AI first listed every gap in the PRD with an assumption and its impact; I approved, changed or rejected each one before any code (e.g. I chose the request flow, hiding the phone, one fixed timezone, and the build order). After each spec two agents ran on the diff: `correction-watch` (`.claude/agents/correction-watch.md`, logs AI mistakes to `docs/ai-corrections.md`) and `reviewer` (READY / NOT READY). Then I reviewed and committed.
- **Where the AI got it wrong** (all from `docs/ai-corrections.md`, 31 entries):
  - **Deadline (caught by me):** it planned to email the client and assumed the PRD's 5 days; the real window was 6 hours. I stopped that and moved open questions into `ASSUMPTIONS.md`.
  - **Wrong person in the title (caught by me in a manual test):** the booking page said "Booking with Ana Souza" even to Ana. No test or agent had caught it.
  - **Money bug (caught by the reviewer agent, NOT READY):** the cancel button showed "full refund", but the server decided the refund from the status at submit time. If the photographer accepted a session less than 48 h away in between, the client lost the deposit without warning. Fixed by making the shown outcome binding; tested with a real-database race.
  - **Deadlock (caught by a flaky test):** the AI's own booking transaction (insert → charge → update) deadlocked when two clients booked the same slot at once, about 1 run in 20. Found from the Postgres log; fixed with a per-photographer advisory lock and a 5-round race test.
  - **Calendar feed injection (caught by the reviewer agent):** a lone carriage return in a client's note could add lines or events to the photographer's calendar feed. Fixed by escaping every line break and removing control characters.
  - **Timezone slips (caught by correction-watch, twice):** card expiry and review month/year used UTC instead of São Paulo time, wrong after 21:00 on the last day of a month.
  - **Tests that did not test what they claimed** (several, caught by correction-watch): e.g. a test titled "declined or cancelled frees the slot" only tested declined.
- I reviewed each spec's report (including the agents' findings), tested the main flows by hand in the browser, and made every commit myself.

## 8. Starting point (transparency)

I started from my own starter template, prepared before I received the PRD (commits `2346a6f` "project starter" and `0494498` "add correction-watch agent", both marked "prepared before the challenge"): Next.js + TypeScript, Prisma/Postgres, cookie-session auth with roles, Docker Compose, Vitest/Playwright, the review agents and the doc templates. It shipped with a small `tasks` example slice, which spec 01 removed. Everything specific to Lenslink was built inside the window; see the git history.

## 9. Execution log (2026-11-28, commit times)

| Time | Step |
|---|---|
| 08:31–08:47 | PRD read, gaps listed, assumptions approved, TRD, spec 01 |
| 09:00 | Spec 01: auth, roles, seed |
| 09:26 | Spec 02: profile, availability, public pages |
| 10:03 | Specs 03 + 04: booking with simulated deposit, accept/decline |
| 10:19 | Spec 05: cancel and the 48-hour rule |
| 10:39 | Spec 06: dashboard, calendar, history |
| 10:51 | Spec 07: share link |
| 11:08 | Spec 08: outbox emails, SMS, reminders |
| 11:25 | Spec 09: reviews |
| 11:41 | Spec 10: ICS feed finished (commit `238e6b0`) |
| 11:43–12:15 | Clean-clone check from GitHub, README, ADRs, ASSUMPTIONS review |

## 10. Tests

- **Unit (Vitest, `npm run check`):** business rules (deposit math, 48-hour boundary, transitions, slots, reminders, ICS format), permission matrix, schemas, services with a mocked DB.
- **Database (`npm run test:db`):** the exclusion constraint, simultaneous booking and accept/decline/cancel races, rating CHECK, reminder idempotency, calendar link reset.
- **E2E (Playwright):** the main flow (book → accept → confirmed) and one negative case per area: declined card, decline with refund, cancel, wrong-role access, incomplete photographer not listed, share link logged out and made-up token, review and no review form for upcoming bookings, calendar feed and made-up token.
- Green tests don't prove the design is right; the decisions above are what I'd defend.

## 11. What I'd do with more time

- Real payments (authorize/capture, idempotency, refund webhooks) and real email/SMS with retries.
- A scheduler for reminders, and auto-expiry of unanswered requests.
- Per-user timezones with DST; minimum notice and booking horizon.
- Rescheduling; travel time between sessions; partial-day blocks.
- Password reset, email verification, login rate limiting.
- Fix the soft 404s (route-level `loading.tsx` or Suspense boundaries instead of group-level).
- Accessibility pass with a screen reader, and real-device checks.
- CI running check, DB tests and E2E on every push.

## 12. Final checklist

- [x] Clean clone of all ten specs (`238e6b0`) into an empty folder + `docker compose up --build`: 7 migrations applied, seed done, home opens, Carla logs in and sees her bookings, Ana's calendar feed answers (2026-11-28 12:07)
- [x] Demo logins work; main flow works
- [x] `npm run check`, `npm run test:db` and E2E pass
- [x] No secrets committed (`.env` is git-ignored)
- [x] Final AI session export in `ai-sessions/` and the video link
