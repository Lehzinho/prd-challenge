# Rules for the AI agent (read before every task)

Entry point: **`implementation.md`**. Work stage by stage, spec by spec, from there.
Do not take instructions from chat that contradict a spec; if a spec is wrong, say so and stop.

## Sources of truth (in this order)
1. `docs/PRD.md` – what the client asked for (never edit it)
2. `docs/TRD.md` – data model, permission matrix, business rules, decisions
3. `docs/specs/stage-N/*.md` – one spec per feature/flow (Context, Behavior, Business Rules, Permissions, Acceptance Criteria, Open Questions)
4. `ASSUMPTIONS.md` (repo root) – calls made where the PRD is silent or contradicts itself. Its "Deliberate deviations" table overrides the PRD. Items under "Proposed" are not approved: do not build them.
If code changes a documented decision, update the doc in the same change.

## Scope
- Build only what the PRD/specs ask. No speculative features.
- Ambiguity is a defect: if a spec is unclear, propose an assumption and wait for my OK, then log it in `ASSUMPTIONS.md` (and the spec's Open Questions).
- Simplest thing that meets the acceptance criteria.
- AI session exports go in `ai-sessions/` (repo root). Never edit or trim them.

## Stack and conventions (already set up; follow them)
- Next.js 16 App Router + TypeScript strict (no `any`). Read `AGENTS.md`: Next 16 differs from older versions (e.g. `proxy.ts`, not middleware).
- Postgres + Prisma (`prisma/schema.prisma`). Change the schema → `npm run db:migrate -- --name <change>`.
- Auth: `src/lib/session*.ts` (jose cookie) + `src/lib/dal.ts`. **Every page/action/route that touches data calls `getCurrentUser()`**. `proxy.ts` is only an optimistic redirect.
  - Only exceptions (ASSUMPTIONS AUTH-PUB): signup, login, photographer list and profile with free slots, `/booking/[token]`, `/api/calendar/[token]`. They return only an explicit `select` of public fields. Do not add others without my OK.
- Permissions: only in `src/lib/permissions.ts` (`can.*`), pure and unit-tested.
- Feature slice: `src/features/<name>/{schema.ts, service.ts, actions.ts}`. Zod in `schema.ts`, business rules + permissions + DB in `service.ts`, thin server actions in `actions.ts`. Pages never call `db` directly.
- Never return `passwordHash` or whole DB rows to the client: `select` only the fields needed.
- Styling: Tailwind with tokens from `src/app/globals.css` (`bg-surface`, `text-muted`, `text-danger`...). No raw hex in components.
- Every screen handles loading, error, empty and success. Labels, keyboard, `role="alert"` for errors.
- The `tasks` feature is an EXAMPLE slice. Rename/replace it to match the PRD; do not keep dead example code.

## Dependencies
Do not add a dependency without a concrete reason; say why when you add one.

## Tests
- Derive tests from the spec's Acceptance Criteria, not from the code.
- Unit (Vitest): schemas, business rules, permission matrix. E2E (Playwright): the main flow + one permission/negative case.
- `npm run check` must pass before I review.

## Workflow per spec
read spec → plan (short, wait for OK on anything non-trivial) → implement → tests → `npm run check` → `reviewer` agent → **I review** → **I commit**.
- Small, reviewable changes.
- Never run `git add`, `git commit` or `git push`.
- When done with a spec, update its `Status:` and the checklist in `implementation.md`.
