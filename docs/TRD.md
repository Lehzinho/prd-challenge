# TRD (lite) — derived from `docs/PRD.md`

> Small-profile TRD for a 4h build. Every TBD becomes an Open Question in `docs/ASSUMPTIONS.md`.

## 1. Summary
<2–3 lines: what the app does, for whom, the one flow that must work.>

## 2. Roles
| Role | Who | Notes |
|---|---|---|
| ADMIN | ... | ... |
| MEMBER | ... | ... |

## 3. Permission matrix
<!-- Mirrors src/lib/permissions.ts. Keep them in sync. -->
| Action | ADMIN | MEMBER |
|---|---|---|
| ... | ✅ | own only |

## 4. Data model
| Entity | Fields (type, required) | Relations | Notes |
|---|---|---|---|
| User | email (unique), name, passwordHash, role | 1–N ... | seeded demo users |
| ... | ... | ... | ... |

## 5. Business rules
| ID | Rule | Enforced in | Test |
|---|---|---|---|
| BR1 | ... | `src/features/.../schema.ts` or `service.ts` | `*.test.ts` |

## 6. Screens / routes
| Route | Purpose | Roles |
|---|---|---|
| /login | sign in | public |
| /dashboard | ... | all |

## 7. Integrations
<External APIs / AI calls, if any. Timeouts, error handling, what is mocked.>

## 8. Non-functional
- Runs with `docker compose up --build`
- Auth: httpOnly cookie, bcrypt, server-side checks on every data access
- Accessibility: labels, keyboard, visible errors

## 9. Decisions
| Decision | Alternatives | Why |
|---|---|---|

## 10. Open questions
See `docs/ASSUMPTIONS.md`.
