# Lenslink

> Clients book an independent photographer for a session; photographers run their bookings from one dashboard.

## Quick start (one command)

```bash
cp .env.example .env        # optional for Docker, required for local dev
docker compose up --build
# open http://localhost:3010
```

Demo accounts (seeded automatically):

| Role | Email | Password |
|---|---|---|
| Photographer | ana@demo.test | demo1234 |
| Photographer | bruno@demo.test | demo1234 |
| Client | carla@demo.test | demo1234 |
| Client | diego@demo.test | demo1234 |

The seed also creates bookings in every status for Ana (pending request, confirmed upcoming, completed with a review, completed without one for Diego to review, cancelled, declined), so both dashboards have data on first run.
You can also create your own account at `/signup` and choose a role.

**Calendar sync (photographers):** Dashboard → "Calendar sync" has a private iCalendar link for Google/Apple Calendar subscriptions, plus "Download .ics" (a hosted calendar cannot reach localhost) and "Reset link".

**Emails and SMS are simulated:** they are written to an outbox, visible to each user at `/outbox` (header link "Outbox").
24-hour reminders: `npm run reminders` (or `docker compose exec app npm run reminders`). The seed includes one confirmed session about 20 hours after the first seed, so a run within ~19 hours of seeding has something to send (later: `npm run db:reset` or `docker compose down -v` to re-create it). Running it again sends nothing new.
Upgrading a local database created before 2026-11-28 (ASSUMPTIONS A13): run `npm run db:reset`, or with Docker `docker compose down -v` before `docker compose up --build`. Both delete local data.

Requirements: Docker + Docker Compose.

<details><summary>Run without Docker</summary>

```bash
npm install
docker compose up -d db          # or any local Postgres matching DATABASE_URL
npm run db:migrate && npm run db:seed
npm run dev
```
Checks: `npm run check` (typecheck + lint + unit tests) · DB constraint tests: `npm run test:db` (needs the local DB) · E2E: `npm run build && npm run test:e2e` (cleans up the bookings and users it creates)
</details>

---

## 1. The problem
<3–5 lines restating the PRD in my own words.>

### Requirements coverage
| # | Requirement (PRD) | Status | Spec | Where |
|---|---|---|---|---|
| FR1 | ... | ✅ Done | `docs/specs/stage-1/...` | `src/features/...` |
| FR2 | ... | ⚠️ Partial — see Out of scope | ... | ... |

## 2. How I worked (spec-driven)
PRD → `ASSUMPTIONS.md` (gaps) → `docs/TRD.md` (data, roles, rules) → one spec per flow in `docs/specs/stage-N/` → `implementation.md` as the AI's entry point → implement → tests → review → manual commit.
The specs, not chat prompts, drove the AI agent.

## 3. Architecture
```
Browser ──> Next.js (server components + server actions)
              ├─ proxy.ts        optimistic redirect (cookie only)
              ├─ lib/dal.ts      real auth check on every data access
              ├─ features/*/     schema (Zod) → service (rules + permissions) → actions
              └─ Prisma ──> PostgreSQL
```
- **Folder map:** `src/app` routes · `src/features/<x>` feature slices · `src/lib` auth, db, permissions · `src/components/ui` primitives · `prisma/` schema + seed · `docs/` PRD, TRD, specs, assumptions
- **Data model:** see `docs/TRD.md` §4 (and `prisma/schema.prisma`)

### Main flows
1. **<flow>:** form → Zod → service (permission + rule) → DB → revalidate → UI
2. ...

## 4. Technical decisions
| Decision | Alternatives | Why |
|---|---|---|
| Next.js server actions, no separate API | Express/REST API | one deployable, typed end to end, enough for this scope |
| Postgres + Prisma | SQLite, Drizzle | relational data + migrations; Prisma is what I use daily |
| Own session (jose cookie + DAL) | Auth.js | credentials-only login; fewer moving parts to explain; follows the Next.js auth guide |
| Permissions as pure functions | checks scattered in pages | one matrix, unit-tested, mirrors the TRD |
| Filters in the URL | client state | shareable, survives reload, no extra library |
| ... | ... | ... |

### Business rules
See `docs/TRD.md` §5 — each rule links to where it is enforced and tested.

## 5. Out of scope (on purpose)
- <...> — not in the PRD
- Password reset, sign-up flow, email — <if not in PRD>
- Rate limiting on login, audit log — would add for production

### Trade-offs to discuss
- ...

## 6. What I'd do with more time
- ...

## 7. How I used AI
- **Tool:** Claude Code (<model>). Session export: `ai-sessions/`.
- **Rules given to the AI:** `CLAUDE.md` (scope, stack conventions, every data access through the DAL, no new deps without reason, tests from acceptance criteria, never commit).
- **Entry point:** `implementation.md` — the agent worked spec by spec, not from free-form prompts.
- **Agents:** `.claude/agents/reviewer.md` (READY/NOT READY gate before each commit), `.claude/agents/testing.md` (tests derived from ACs).
- **Where I corrected the AI:** <2–3 concrete, real examples from the session>
- I read and ran everything before committing. Commits are mine.

## 8. Starting point (transparency)
I started from my own starter template, prepared before the timed window: Next.js + TypeScript, Prisma/Postgres, cookie-session auth with roles, Docker Compose, Vitest/Playwright, and the doc templates. It shipped with a small `tasks` example slice, which I <replaced / renamed> to match the PRD. Everything specific to this PRD was built inside the window — see the git history.

## 9. Execution log
| Time | Step |
|---|---|
| 0:00–0:30 | Read PRD, list gaps → ASSUMPTIONS, TRD lite |
| 0:30–1:00 | Specs for stage 1–2, `implementation.md` |
| 1:00–3:30 | Build stage by stage (spec → code → tests → review → commit) |
| 3:30–4:00 | E2E, clean-clone check |
| 4:00–6:00 | README, assumptions, AI export, video |

**Scope-cut order:** runs with one command → core rules → main flow + errors → tests → secondary features → polish.

## 10. Tests
- Unit: business rules, permission matrix, schemas, UI field accessibility.
- E2E: login redirect, main flow, permission isolation, generic login error.
- Green tests don't prove the design is right; the decisions above are what I'd defend.

## 11. Final checklist (clean clone)
- [ ] `git clone` into an empty folder → `docker compose up --build` works with no manual step
- [ ] Demo logins work, main flow works
- [ ] `npm run check` passes; E2E passes
- [ ] No secrets committed (`.env` ignored)
- [ ] README, ASSUMPTIONS, AI export, video link included
# prd-challenge
