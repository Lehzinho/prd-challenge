# PRD (paste the client's PRD here, unchanged)

> Do not edit below this line. Interpretations go to `docs/ASSUMPTIONS.md` and `docs/TRD.md`.

Photographer Booking App PRD (Dev Challenge)
24 nov 2026 · @Jesus

1. Challenge instructions
   Read this section fully before you start. It tells you exactly what to do, what to submit, and how we'll evaluate it.
   Your task: build a working, demo ready version of Lenslink from the PRD below, using the AI tools of your choice, in about 4 hours of work.
   Rules
   Time: plan for about 4 hours of work. You have 5 calendar days from the day you receive this to submit. We'd rather see a smaller scope done well than everything half-done.
   Stack: your choice. Any language, framework, or hosting.
   AI: use any AI tools you want (Claude Code, Codex, Cursor, Copilot, ChatGPT, or others). We want to see how you use them.
   Work alone. It must be your own work, and you must be able to explain every decision in it.
   Use git from the start.
   Step by step
   Read the PRD below, all of it.
   Send your questions (optional). Before you start building, email [recruiting email] with any clarifying questions about the PRD. One email is best. We reply within 24 hours. Asking questions is welcome.
   Build the app. Anyone should be able to run it locally from your README, and be able to try both roles (client and photographer) without extra setup.
   Save your AI sessions. Export the full transcript of every AI session you use (for example Claude Code /export, Codex session logs, or a Cursor chat export) into an ai-sessions/ folder in your repo. Do not edit or trim them. If your tool can't export, copy-paste or screenshots are fine.
   Write README.md: how to run the app, your stack and why you chose it, what works, and what doesn't.
   Write ASSUMPTIONS.md: what you assumed where the PRD wasn't clear, what you chose to leave out and why, and the questions you would ask the client if you could.
   Record a video of 7 minutes or less (Loom or similar). Show the app working end to end for both roles, explain how you approached the build and how you used AI, and show one moment where the AI got something wrong and what you did about it.
   Submit everything in the last thread shared by LowCode via email (link to app, repo, and stack used)
   What to submit
   A link to your repo (public, or private with access granted to [GitHub username]) containing the code, README.md, ASSUMPTIONS.md, and the ai-sessions/ folder.
   A link to your video (anyone with the link can view).
   Optional: a link to a deployed version.
   How we'll evaluate
   We are not grading visual polish. We look at how you work with AI, the judgment you show on the PRD, how well the app works, and how clearly you communicate in your README, assumptions, and video.
   What happens next
   We reply within 3 business days. If we move forward, you'll do a 45-minute live demo with a senior developer: you'll walk us through the app, make a small live change, and answer questions about your choices.
2. Overview
   Lenslink is a web app where clients book a photographer for a session and photographers manage their bookings in one place. The MVP covers one client booking one photographer for one session at a time.
   Goal of the MVP: show that clients will book online and that photographers will use the app to run their schedule instead of texts and spreadsheets.
   Who it's for: individuals booking portraits, family, event, and small-business shoots, and independent photographers who work on location.
3. Users and roles
   There are two roles. Both sign up with email and password, and each account has exactly one role.
   Role
   What they can do
   Client
   Browse photographers, view a photographer's profile and availability, book a session, see and cancel their own bookings
   Photographer
   Create a profile (name, bio, city, hourly rate, session lengths offered), set their availability, see and manage the bookings made with them

There is no admin role in the MVP. 4. Booking flow
A client books a session in four steps:
The client opens a photographer's profile and sees their available dates and times.
The client picks a date and time from the photographer's calendar.
The client enters the shoot location and a short note (type of shoot, number of people).
The client submits the booking. Bookings are confirmed instantly, and the client sees a confirmation screen and receives a confirmation email.
A client can have several bookings, with the same photographer or different ones. Each booking has one client and one photographer. 5. Photographer dashboard
Photographers keep up with their work from one dashboard:
A list of upcoming bookings, sorted by date, showing client name, date, time, location, and notes.
A calendar view of the same bookings.
Photographers review and accept or decline each booking request. Accepted bookings stay on the calendar; declined ones are removed and the client is told.
A way to set weekly availability (which days and hours they work) and to block off specific dates.
A history of past bookings. 6. Cancellations and payments
Clients pay a 30% deposit by card when they submit a booking; the balance is settled directly between client and photographer after the shoot.
A client can cancel up to 48 hours before the session and gets the deposit back in full.
Within 48 hours of the session, the deposit is not refunded.
If a photographer cancels or declines, the client gets a full refund.
Both sides see the booking's current status (for example: upcoming, completed, cancelled). 7. Sharing and notifications
Each booking gets a shareable link (for example /booking/1234) so clients can send it to family, a venue, or an event planner. Anyone with the link can see the booking details, including the shoot address, date, time, and the client's phone number, without logging in.
Both parties receive an email when a booking is created, changed, or cancelled, and a reminder 24 hours before the session. 8. Requirements and scope
Everything described in this document is required for the MVP. In addition, the MVP includes:
Photographers can sync their bookings with Google Calendar and Apple Calendar.
Clients receive SMS reminders as well as email.
Clients can leave a star rating and a short review after a completed session.
The app should feel fast and work on any device.
Out of scope for the MVP: admin tools, in-app chat, teams or studios with several photographers, photo delivery and galleries.
