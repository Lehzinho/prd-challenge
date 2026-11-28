# Star rating and short review

Stage: 4 · Status: In Review (check, test:db, build, E2E pass; review findings fixed) · Depends on: 08
Source: PRD §8 ("clients can leave a star rating and a short review after a completed session"); TRD §3 (Review row), §4 (Review), BR14; ASSUMPTIONS R1, R2, A27, A30

## Behavior
- **Who and when (BR14):** the booking's client, once the session is Completed (`CONFIRMED` and ended, A27). One review per booking; no edit, delete or reply (R1).
- **Form** on `/bookings/[id]`: rating 1–5 (radio buttons labelled "1 star" … "5 stars", keyboard friendly), optional text up to 500 characters. Submit "Post review". After posting, the page shows "Your review" with the stars and text.
- **Refusals:** not completed yet → "You can review once the session has taken place."; already reviewed → "You already reviewed this session."; anyone else → "Booking not found."
- **Public profile** `/photographers/[id]`: average rating with one decimal and the count ("★ 4.5 · 2 reviews"), and the latest 20 reviews, newest first, showing the client's **first name only**, stars, text and month/year (A30). No reviews: "No reviews yet."
- DB: `Review { bookingId (unique), rating 1–5 (CHECK), text? }`, cascades with the booking.
- Seed: one 5-star review on Carla's completed session with Ana; one more completed Diego→Ana session left unreviewed for the demo (R2).

## Acceptance Criteria
- [ ] AC1: Schema: rating must be an integer 1–5; text optional, trimmed, ≤500; empty text stored as none. (unit)
- [ ] AC2: Only the booking's client, only when Completed, only once. (unit)
- [ ] AC3: Average and count; first name only; newest first, at most 20. (unit)
- [ ] AC4: A client reviews a completed session; the review appears on the photographer's public profile. (E2E)
- [ ] AC5 (negative): An upcoming booking shows no review form. (E2E)

## Open Questions
- [x] A30 logged 2026-11-28 (first name, average format, 20 shown).
