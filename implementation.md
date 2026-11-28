# implementation.md — build plan (AI entry point)

> Read `CLAUDE.md` first. Then work through the stages below, one spec at a time.
> The human (me) reviews and commits after each spec.

## Project
- **Name:** Lenslink (photographer booking)
- **Profile:** Small (single app, 4 stages). Deadline 2026-11-28 14:00
- **PRD:** `docs/PRD.md` · **TRD:** `docs/TRD.md` · **Assumptions:** `ASSUMPTIONS.md`

## Tech stack (fixed for this build)
| Layer | Choice | Where |
|---|---|---|
| App | Next.js 16 (App Router, server actions) + TypeScript strict | `src/app` |
| Data | PostgreSQL 16 + Prisma 6 | `prisma/schema.prisma` |
| Auth | Email + password (bcrypt), signed httpOnly cookie (jose), DAL checks | `src/lib/session*.ts`, `src/lib/dal.ts`, `src/proxy.ts` |
| Permissions | Role matrix as pure functions | `src/lib/permissions.ts` |
| Validation | Zod at every server boundary | `src/features/*/schema.ts` |
| UI | Tailwind 4 + tokens | `src/app/globals.css`, `src/components/ui` |
| Tests | Vitest + RTL (unit), Playwright (E2E) | `src/**/*.test.ts(x)`, `e2e/` |
| Run | `docker compose up --build` | `docker-compose.yml`, `Dockerfile` |

## Stages
Build order approved in `ASSUMPTIONS.md` (BUILD). Numbers = build order = scope-cut order: cut from the end. One spec per step, written just before it is built.

### Stage 1 — Accounts and the booking request
- [x] 1. `docs/specs/stage-1/01-auth-and-seed.md` — Status: Done (commit 75e0037)
- [x] 2. `docs/specs/stage-1/02-profile-and-availability.md` — Status: Done (commit 1db7bd4)
- [x] 3. `docs/specs/stage-1/03-booking.md` — Status: Done (commit 6cc6f02)

**Required tests (user, 2026-11-28):**
- Spec 03 (booking): unit tests for no double booking (BR2, overlap/concurrency) and deposit math (BR5: 30%, rounding, cents).
- Spec 05 (cancel): unit tests for the 48-hour boundary (BR7: exactly 48h refundable, 47h59 forfeited, pending always refunded).
- Final E2E (replaces spec-level main flows once spec 04 lands): client books → photographer accepts → client sees booking confirmed.

### Stage 2 — Running the schedule
- [x] 4. `docs/specs/stage-2/04-accept-decline.md` — Status: Done (commit 6cc6f02)
- [x] 5. `docs/specs/stage-2/05-cancel-and-refund.md` — Status: Done (commit 48b4e2c)
- [x] 6. `docs/specs/stage-2/06-dashboard-and-history.md` — Status: Done (commit 886949e)

### Stage 3 — Sharing and notifications
- [x] 7. `docs/specs/stage-3/07-share-page.md` — Status: Done (commit 0d7f882)
  - Note (user): add the share route to the public list in `src/proxy.ts` and test it logged out.
- [ ] 8. `docs/specs/stage-3/08-outbox-and-reminders.md` — Status: In Review (email + SMS rows, reminder script)

### Stage 4 — Extras (only if time is left)
- [ ] 9. `docs/specs/stage-4/09-reviews.md` — Status: not written
- [ ] 10. `docs/specs/stage-4/10-ics-feed.md` — Status: not written
- [ ] Polish: empty/loading/error states review, accessibility pass

## Definition of done (per spec)
- [ ] All Acceptance Criteria covered by a test or a manual check written in the spec
- [ ] `npm run check` passes
- [ ] `reviewer` agent: READY
- [ ] Human review + manual commit
- [ ] Spec `Status: Done`

## Deviations log
<!-- Anything the implementation changed vs. the specs/TRD. Also update the doc itself. -->
| Spec | What changed | Why |
|---|---|---|
| 07 | Share page lives at `src/app/booking/[token]` (outside the `(public)` group), rendering its own `<main>` under the root layout | The group's `loading.tsx` starts streaming before `notFound()`, so an unknown token answered 200. Outside the group it is a real 404. Known limitation left as is: `/photographers/<unknown>` and `/bookings/<not yours>` show the not-found page with status 200 (soft 404), same cause; the user sees the right page |
| 03/04 | E2E suite cleans up after itself (`e2e/cleanup.ts` as Playwright global setup + teardown: bookings at `E2E test location`, users `e2e-*`/`photog-*@demo.test`) | Runs were leaving pending bookings and test users in the dev DB (found by the developer's manual test) |
| 01 | Logged-in user on `/login` or `/signup` is sent home by the page (DB check via `getOptionalUser`), not by `proxy.ts` | Proxy only sees the cookie; a cookie for a deleted user (e.g. after `db:reset`) caused a `/login` ↔ `/` redirect loop |
