# implementation.md — build plan (AI entry point)

> Read `CLAUDE.md` first. Then work through the stages below, one spec at a time.
> The human (me) reviews and commits after each spec.

## Project
- **Name:** <from PRD>
- **Profile:** Small (single app, 2–4 stages) — 4h build window
- **PRD:** `docs/PRD.md` · **TRD:** `docs/TRD.md` · **Assumptions:** `docs/ASSUMPTIONS.md`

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
<!-- Fill from the TRD. Keep 2–4 stages. Order = scope-cut order (stage 1 must ship). -->

### Stage 1 — Data model + auth/roles + core flow
- [ ] `docs/specs/stage-1/<core-flow>.md` — Status: Draft
- [ ] Rename/replace the `tasks` example slice to the PRD's main entity

### Stage 2 — Secondary flows
- [ ] `docs/specs/stage-2/<flow>.md` — Status: Draft

### Stage 3 — List/filters/dashboard
- [ ] `docs/specs/stage-3/<flow>.md` — Status: Draft

### Stage 4 — Polish (only if time is left)
- [ ] empty/loading/error states review, accessibility pass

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
