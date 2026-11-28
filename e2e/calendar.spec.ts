import { expect, test } from "@playwright/test";

// Spec 10. Needs a seeded DB: Ana has confirmed sessions (Diego upcoming, Diego/Carla in the past) and a cancelled
// and a declined one, which must not be in the feed. Does not reset the token (it would break real subscriptions;
// reset is covered by src/features/calendar/reset.db-test.ts).

// Main flow: AC5 — the feed works without a session and contains the confirmed session, no phone.
test("a photographer's calendar feed works logged out and lists confirmed sessions only", async ({ page, playwright, baseURL }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ana@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Calendar sync" })).toBeVisible();
  const feedPath = await page.getByRole("link", { name: /^\/api\/calendar\// }).getAttribute("href");
  expect(feedPath).toMatch(/^\/api\/calendar\/[A-Za-z0-9_-]{32}$/);

  // A client with no cookies, like Google or Apple Calendar fetching the feed.
  const calendarApp = await playwright.request.newContext({ baseURL });
  const res = await calendarApp.get(feedPath!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
  expect(res.headers()["referrer-policy"]).toBe("no-referrer");
  const ics = (await res.text()).replace(/\r\n /g, "");
  expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
  expect(ics).toContain("SUMMARY:Photo session: Diego Rocha");
  expect(ics).toContain("STATUS:CONFIRMED");
  // AC2 against seeded data: past confirmed kept (A31), cancelled and declined left out.
  expect(ics).toContain("LOCATION:Jardim Botânico\\, São Paulo"); // completed (past) confirmed session
  expect(ics).not.toContain("Vila Madalena"); // cancelled
  expect(ics).not.toContain("Santos"); // declined
  for (const ev of ics.split("BEGIN:VEVENT").slice(1)) expect(ev).toContain("STATUS:CONFIRMED");
  expect(ics).not.toContain("+55"); // no phone (A31)
  expect(ics).not.toContain("R$"); // no money

  const download = await calendarApp.get(`${feedPath}?download=1`);
  expect(download.headers()["content-disposition"]).toContain("attachment");
  await calendarApp.dispose();
});

// Negative: AC6 — a made-up token is a plain 404.
test("a made-up calendar token returns 404", async ({ request }) => {
  const res = await request.get(`/api/calendar/${"x".repeat(32)}`);
  expect(res.status()).toBe(404);
});
