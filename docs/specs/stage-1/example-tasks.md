# Example — Tasks list and status change

Stage: 1
Status: Done (starter example — replace with the PRD's specs)
Depends on: none
Source: starter example

## Context
A signed-in user manages their own tasks; an admin oversees everyone's. Entry point after login.

## Behavior
- `/tasks`: table with title, owner, status; search by title and filter by status (in the URL, survives reload).
- Empty state when no rows match. Status change inline; error shown next to the row (`role="alert"`).
- `/tasks/new`: title (3–120 chars, trimmed), notes optional (≤2000). Field errors under the field.

## Business Rules
- BR1: a DONE task cannot go back to TODO directly; same-status moves are rejected.

## Permissions
- MEMBER: sees and updates own tasks only. ADMIN: sees and updates all. "Not found" and "not yours" return the same message.

## Acceptance Criteria
- [x] AC1: unauthenticated `/tasks` redirects to `/login` (e2e)
- [x] AC2: member creates a task and sees it in the list (e2e)
- [x] AC3: member never sees admin tasks (e2e)
- [x] AC4: title < 3 chars is rejected with a field message (unit)
- [x] AC5: DONE → TODO is rejected (unit)
- [x] AC6: wrong password shows one generic message (e2e)

## Open Questions
- none
