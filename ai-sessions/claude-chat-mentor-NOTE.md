# Second AI session: Claude chat (mentor / tester)

This file is a **summary written by the assistant, not a verbatim transcript**. Besides the Claude Code session exported in this folder, I kept a separate Claude chat (text and voice) open during the challenge. The voice part cannot be exported as a file, so this note records what that chat was used for.

## What it did

- **Before the challenge (27 Nov):** helped me prepare the starter template (Next.js, Prisma/Postgres, cookie auth, Docker Compose, test tooling, doc templates and the reviewer/testing/correction-watch agents) and rehearse the setup.
- **PRD reading (08:15):** read the PRD and listed its traps: instant confirmation vs accept/decline, the public link exposing the phone, the phone never being collected, "30% of what", the scope being too large for 4 hours, missing statuses. It also pointed out that the recruiter's email set a 6-hour deadline, not the PRD's 5 days.
- **Prompts:** drafted several of the prompts I pasted into Claude Code (the corrections after the first analysis, the review notes during spec 6, the packaging prompt). They appear in the Claude Code exports as my messages.
- **Manual testing in my browser:** it drove Chrome on my machine to test specs 3 to 9 by hand. It found two problems that the automated tests and review agents had missed: the booking page title showing the photographer's own name to the photographer, and Playwright runs leaving bookings in the dev database. Both are in `docs/ai-corrections.md`.
- **Code review (10:20):** read the code for specs 1 to 5 and flagged that "Completed" was never shown, that the Docker run was untested, and a stale comment.
- **Pace and packaging:** kept time, reminded me to export and commit after each spec, and helped me outline and rehearse the video.

## What it did not do

- It did not write application code or commit anything. All code came from the Claude Code session; all commits are mine.
