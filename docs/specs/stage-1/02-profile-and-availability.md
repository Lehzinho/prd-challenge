# Profile, availability, public list and profile

Stage: 1 · Status: In Review (check, build, E2E pass) · Depends on: 01
Source: PRD §3, §4 step 1, §5 (weekly hours, blocked dates); TRD §3, §4, BR3, BR4, BR9, BR11; ASSUMPTIONS A1, A2, B1–B4, P6, Q-T3, T5, T8, TIME-1, TIME-2, A14–A18

## Behavior
- **`/dashboard/profile`** (photographer): name, city, bio, hourly rate in R$, session lengths (checkboxes 60/120/180/240 min). Saves name onto `User`, the rest onto `PhotographerProfile` (created on first save). Shows "Profile saved." in `role="status"`.
- **`/dashboard/availability`** (photographer): list of weekly windows (weekday, start hour, end hour) with add and remove; list of blocked dates with add and remove. A new window may not overlap another on the same weekday.
- **`/photographers`** (public): photographers with a complete profile (BR9), sorted by name, filter by city (select of listed cities). Shows name, city, rate, lengths.
- **`/photographers/[id]`** (public): name, city, bio, rate, lengths; free slots for one length (`?length=`, default shortest) over 7 days from `?from=` (default today), with previous/next week links. Incomplete or unknown profile → 404. Slots are plain text here; spec 03 makes them bookable.
- Anonymous `/` → `/photographers`. Header on public pages shows Log in / Sign up, or the user's nav. Nav: client gets "Photographers"; photographer gets "Profile" and "Availability".

| Field | Rule |
|---|---|
| name, city | trimmed, 1–80 |
| bio | trimmed, 1–1000 |
| hourly rate | R$ 1,00–10.000,00; accepts `250`, `250,50`, `250.50`; stored as cents |
| session lengths | at least one of 60, 120, 180, 240 |
| window | weekday 0–6, whole hours, start 0–23 < end 1–24, no overlap same weekday |
| blocked date | `YYYY-MM-DD`, today or later (São Paulo), once per date |

## Rules and permissions
BR3, BR4, BR9, BR11 (TRD). Slots: pure `computeSlots` in `src/features/availability/slots.ts`; busy intervals come from bookings in spec 03 (none yet). Edit profile/availability = own only (`can.editSchedule`). Public routes per AUTH-PUB, explicit `select`, never email.

## Acceptance Criteria
- [ ] AC1: Photographer saves a valid profile; values show again on reload. (E2E main flow)
- [ ] AC2: Invalid rate (`0`, `abc`, `10000,01`), no session length, empty bio are rejected with a field message. (unit)
- [ ] AC3: Overlapping window on the same weekday is rejected; touching windows (9–12, 12–14) are allowed. (unit)
- [ ] AC4: Slots start on whole hours, fit fully inside one window, skip blocked dates, past instants and busy intervals, and depend on the chosen length. (unit)
- [ ] AC5: Anonymous visitor sees the list and a profile with slots; a blocked date shows no slots. (E2E main flow)
- [ ] AC6 (negative): A newly signed-up photographer (incomplete profile) is not listed. (E2E)
- [ ] AC7: A photographer cannot delete another photographer's window or blocked date. (unit on `can.editSchedule` + service scoping)
- [ ] AC8: Times show in São Paulo time, money as R$ (e.g. R$ 250,00). (unit)

## Open Questions
- [x] Spec-level defaults A14–A18 (rate format and bounds, field sizes, 7-day slot pages, no past blocked dates, exact city match) logged in ASSUMPTIONS.md, 2026-11-28.
- Note for spec 03: `proxy.ts` treats `/photographers/*` as public, so `/photographers/[id]/book` must call `requireClient()` itself.
