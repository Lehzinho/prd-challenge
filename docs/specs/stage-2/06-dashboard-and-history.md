# Photographer dashboard: upcoming, calendar, history

Stage: 2 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 05
Source: PRD §5 (list sorted by date with client name, date, time, location, notes; calendar view; history), §6 (both sides see the current status); TRD §4 (COMPLETED derived), §6; ASSUMPTIONS C6, D1, D2, D3, L3, R2, A26, A27

## Behavior (`/dashboard`, photographer)
1. **Requests** (spec 04, unchanged).
2. **Upcoming:** `CONFIRMED` sessions not yet ended, soonest first: client name, date, time, length, location, note, link to the booking. Empty: "No confirmed sessions coming up."
3. **Calendar:** month grid, Sunday first, `?month=YYYY-MM` with previous/next links, default the current month (São Paulo); an invalid `?month=` shows the current month (A26). Each day lists `PENDING` and `CONFIRMED` sessions as "09:00 Carla Mendes", pending marked with the word "Pending" (not colour only). Declined and cancelled are not shown (C6). Today is marked.
4. **History:** sessions that ended, plus declined and cancelled ones, newest first, with status and deposit state. Empty: "No past bookings yet."

**Completed (L3, A27):** a `CONFIRMED` booking whose end has passed is shown as "Completed" everywhere (dashboard, client `/bookings`, booking page). Nothing is written.

## Rules
Pure helpers in `src/features/bookings/dashboard.ts`: `displayStatus`, `partitionDashboard`, `monthGrid`. One query for the photographer's bookings (explicit `select`), split in code into Requests, Upcoming, Calendar and History. Seed adds one booking per status for Ana, including past ones (R2), idempotently.

## Acceptance Criteria
- [ ] AC1: Upcoming = CONFIRMED and not ended, soonest first; a confirmed session that ended moves to History as Completed. (unit)
- [ ] AC2: History = ended + DECLINED + CANCELLED, newest first; PENDING never in History. (unit)
- [ ] AC3: Calendar shows PENDING and CONFIRMED only, on their São Paulo date; month grid starts on Sunday and covers the month. (unit)
- [ ] AC4: displayStatus: CONFIRMED + ended → COMPLETED; everything else unchanged. (unit)
- [ ] AC5: After accepting, the booking appears in Upcoming and on the calendar. (E2E, in the main flow)
- [ ] AC6: After declining, the booking is in History as Declined and not on the calendar. (E2E, in the decline test)

## Open Questions
- [x] A26, A27 logged 2026-11-28.
