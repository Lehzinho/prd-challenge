# Auth, roles and demo seed

Stage: 1
Status: Ready for review (check, build and E2E pass; awaiting human review + commit)
Depends on: none
Source: PRD §1 ("try both roles without extra setup"), §3; TRD §2, §3, §4 (User), §6, BR15; ASSUMPTIONS A6, A7, A8, B6, R2, ROLE, AUTH-PUB

## Context
Everything else needs an account with a role. Anyone signs up as a client or a photographer with name, email and password, and lands on their role's home. A reviewer cloning the repo must log in as either role straight away, so the seed creates demo accounts. This spec also removes the starter's `tasks` example slice and its `ADMIN`/`MEMBER` roles.

## Behavior

### Data
- `Role` enum becomes `CLIENT | PHOTOGRAPHER`. No default: role is always chosen.
- `User` keeps `email` (unique, stored lowercase), `name`, `passwordHash`, `role`, `createdAt`. Relation to `Task` removed.
- `Task`, `TaskStatus` removed. New migration `roles-and-remove-tasks`.
- `Role` type in `src/lib/session-token.ts` follows the enum.

### Signup — `/signup` (public, AUTH-PUB)
- Form: Name, Email, Password, "I am a…" radio group (Client / Photographer, none preselected). Submit "Create account". Link to `/login`.
- On success: user created with bcrypt hash, session cookie set, redirect to role home.
- States: submit button disabled with "Creating account…" while pending; field errors under each field; form-level error in `role="alert"`; values except password kept after an error.

| Field | Rule | Message |
|---|---|---|
| name | trimmed, 1–80 chars | "Enter your name" / "Name is too long" |
| email | trimmed, lowercased, valid email | "Enter a valid email" |
| email | not already used (case-insensitive) | "An account with this email already exists." |
| password | 8–72 chars | "Use at least 8 characters" / "Use at most 72 characters" |
| role | `CLIENT` or `PHOTOGRAPHER` | "Choose client or photographer" |

- Two signups racing on one email: the unique constraint wins; the loser gets the "already exists" message, not a crash.

### Login — `/login` (public, AUTH-PUB)
- Existing form. Adds link to `/signup`.
- After login, redirect to role home instead of `/dashboard`.
- Wrong email or password: one generic message "Invalid email or password." (unchanged).

### Role homes and guards
- Role home: PHOTOGRAPHER → `/dashboard`, CLIENT → `/bookings`.
- `/` → role home if logged in, else `/login` (spec 2 changes the anonymous case to `/photographers`).
- `/dashboard` (PHOTOGRAPHER) and `/bookings` (CLIENT) exist as page shells: heading plus an empty state ("No bookings yet."). Specs 3–6 fill them.
- Wrong role on a role page → redirect to own role home. Checked on the server via `getCurrentUser()` + `can.*`, not only in `proxy.ts`.
- Header nav by role: PHOTOGRAPHER "Dashboard"; CLIENT "My bookings". Shows name and role, "Log out".
- `proxy.ts`: `/login` and `/signup` public. A logged-in user opening them is sent to their role home by the page itself (DB check), so a stale cookie cannot loop. Other public routes are added by the specs that create them.
- Logout: clears the cookie, goes to `/login` (unchanged).

### Seed (`npm run db:seed`, runs in Docker start)
Idempotent: running twice creates nothing new. Password for all: `demo1234`.

| Email | Name | Role |
|---|---|---|
| ana@demo.test | Ana Souza | PHOTOGRAPHER |
| bruno@demo.test | Bruno Lima | PHOTOGRAPHER |
| carla@demo.test | Carla Mendes | CLIENT |
| diego@demo.test | Diego Rocha | CLIENT |

Later specs extend the same seed (profiles and availability in spec 2, bookings in every status in specs 3–6, reviews in spec 9). README demo table updated in this spec.

### Removed
- `src/features/tasks/*`, `src/app/(app)/tasks/*`, `docs/specs/stage-1/example-tasks.md`, task parts of `e2e/auth-and-tasks.spec.ts` and of `src/lib/permissions.ts`.

## Business Rules
- BR15 (email unique ignoring case; password at least 8; role cannot change).
- No action anywhere updates `User.role`.

## Permissions
TRD §3 has no row for role areas; add two:

| Action | Anonymous | CLIENT | PHOTOGRAPHER |
|---|---|---|---|
| Open client area (`/bookings`) | ❌ → `/login` | ✅ | ❌ → `/dashboard` |
| Open photographer area (`/dashboard/*`) | ❌ → `/login` | ❌ → `/bookings` | ✅ |

As `can.useClientArea(actor)` and `can.usePhotographerArea(actor)` in `src/lib/permissions.ts`.

## Acceptance Criteria
- [ ] AC1: Signing up as Client with valid data creates the account and lands on `/bookings` logged in. (E2E)
- [ ] AC2: Signing up as Photographer lands on `/dashboard`. (E2E or unit on role-home mapping)
- [ ] AC3: Signup with an existing email in different case (`ANA@demo.test`) shows "An account with this email already exists." and creates nothing. (unit/integration)
- [ ] AC4: Signup schema rejects empty name, invalid email, 7-char and 73-char passwords, missing or unknown role (`ADMIN`); accepts the boundaries 8 and 72. (unit)
- [ ] AC5: Stored email is lowercase; login works with any case of the email. (unit/integration)
- [ ] AC6: Each seeded account logs in with `demo1234` and lands on its role home. (E2E: one per role)
- [ ] AC7: Running the seed twice leaves exactly 4 users. (manual check, written in PR notes)
- [ ] AC8 (negative): Logged-in client opening `/dashboard` ends on `/bookings`; photographer opening `/bookings` ends on `/dashboard`. (E2E for one, unit for matrix)
- [ ] AC9 (negative): Anonymous user opening `/bookings` or `/dashboard` ends on `/login`. (E2E)
- [ ] AC10: Wrong password shows "Invalid email or password." and sets no cookie. (unit: `verifyCredentials` returns null, and `login` only calls `createSession` after a match. E2E dropped by the test policy: main flow + one negative)
- [ ] AC11: No response or client prop contains `passwordHash`. (code review: `select` on every user query)
- [ ] AC12: No `tasks` code, route, model or test remains; `npm run check` passes. (grep + check)

### Test map (test policy: unit for rules; E2E = main flow + one negative)
| AC | Covered by |
|---|---|
| AC1, AC6, AC9 | `e2e/auth.spec.ts` main flow |
| AC8 | `e2e/auth.spec.ts` negative + `src/lib/permissions.test.ts` |
| AC2 | `src/lib/permissions.test.ts` (role home) |
| AC3 | `src/features/auth/service.test.ts` (P2002 → EmailTakenError) + `schema.test.ts` (lowercase) |
| AC4, AC5 | `src/features/auth/schema.test.ts` |
| AC10 | `src/features/auth/service.test.ts` (`verifyCredentials` null); message is fixed in `actions.ts` |
| AC7 | manual, done 2026-11-28 after `db:reset` + second `db:seed`, before E2E: 4 users (ana, bruno, carla, diego) |
| AC11 | every user query has `select`; `service.test.ts` checks the create `select` |
| AC12 | `npm run check` + grep for `task` |

## Open Questions
- [x] Q1–Q5 approved 2026-11-28, logged as ASSUMPTIONS A9–A13.
