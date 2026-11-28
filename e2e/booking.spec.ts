import { expect, test, type Page } from "@playwright/test";
import { E2E_LOCATION } from "./cleanup";
import { addDays, localDateOf } from "../src/lib/time";
import { shiftMonth } from "../src/features/bookings/dashboard";

// Specs 03 + 04. Needs a seeded DB. Books Ana's next free slot at E2E_LOCATION; e2e/cleanup.ts
// deletes those bookings before and after the run, so the demo data stays as seeded.

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/); // wait for the session cookie before navigating on
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/** Opens Ana's profile (optionally from a later week) and clicks the first free time. */
async function openFirstFreeSlot(page: Page, daysAhead = 0) {
  await page.goto("/photographers");
  await page.getByRole("link", { name: /Ana Souza/ }).click();
  await expect(page).toHaveURL(/\/photographers\/[^/?]+$/); // wait for the profile before reading its URL
  if (daysAhead > 0) {
    const from = addDays(localDateOf(new Date()), daysAhead);
    await page.goto(`${new URL(page.url()).pathname}?length=60&from=${from}`);
  }
  const slot = page.getByRole("link", { name: /^Book / }).first();
  const label = (await slot.getAttribute("aria-label")) ?? "";
  const profileUrl = page.url();
  await slot.click();
  await expect(page.getByRole("heading", { name: "Request a session with Ana Souza" })).toBeVisible();
  return { label, profileUrl };
}

async function fillForm(page: Page, card: string) {
  await page.getByLabel("Shoot location (address)").fill(E2E_LOCATION);
  await page.getByLabel("Note: type of shoot, number of people").fill("Family portrait, 3 people");
  await page.getByLabel("Your phone").fill("+55 11 98765-4321");
  await page.getByLabel("Card number").fill(card);
  await page.getByLabel("Expiry (MM/YY)").fill("12/30");
  await page.getByLabel("CVC").fill("123");
}

/** Carla requests Ana's first free slot with the good card. Returns the booking path and the slot. */
async function carlaRequestsASession(page: Page, daysAhead = 0) {
  await login(page, "carla@demo.test");
  await expect(page).toHaveURL(/\/bookings$/);
  const slot = await openFirstFreeSlot(page, daysAhead);
  await expect(page.getByText("R$ 75,00").first()).toBeVisible(); // 30% of R$ 250,00 for 1h
  await fillForm(page, "4242 4242 4242 4242");
  await page.getByRole("button", { name: /^Pay R\$\s75,00 deposit and send request$/ }).click();

  await expect(page).toHaveURL(/\/bookings\/[^/?]+\?new=1$/);
  await expect(page.getByRole("status")).toHaveText("Request sent");
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  const bookingPath = new URL(page.url()).pathname;
  await page.goto("/bookings");
  await expect(page.locator(`a[href="${bookingPath}"]`)).toContainText("Pending");
  return { bookingPath, ...slot };
}

/** Spec 08: an outbox card with this subject that links to this booking. */
const outboxMessageFor = (page: Page, bookingPath: string, subject: string) =>
  page
    .getByRole("list", { name: "Messages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: subject, exact: true }) })
    .filter({ has: page.locator(`a[href="${bookingPath}"]`) });

const requestsList = (page: Page) => page.getByRole("list", { name: "Booking requests" });

/** Ana opens her dashboard and finds the request by its link. */
async function anaFindsRequest(page: Page, bookingPath: string) {
  await login(page, "ana@demo.test");
  await expect(page).toHaveURL(/\/dashboard$/);
  const request = requestsList(page).getByRole("listitem").filter({ has: page.locator(`a[href="${bookingPath}"]`) });
  await expect(request).toContainText("Carla Mendes");
  await expect(request).toContainText(E2E_LOCATION);
  return request;
}

/** Spec 06: how many times a booking link appears in Ana's calendar this month and next. */
async function calendarHits(page: Page, bookingPath: string) {
  const month = localDateOf(new Date()).slice(0, 7);
  let hits = 0;
  for (const m of [month, shiftMonth(month, 1)]) {
    await page.goto(`/dashboard?month=${m}`);
    hits += await page.locator(`table[aria-label^="Calendar"] a[href="${bookingPath}"]`).count();
  }
  return hits;
}

// Final main flow (user's request): book → accept → confirmed. Spec 03 AC5 + spec 04 AC6.
test("client books, photographer accepts, client sees it confirmed", async ({ page }) => {
  const { bookingPath, label, profileUrl } = await carlaRequestsASession(page);
  await page.goto(profileUrl);
  await expect(page.getByRole("link", { name: label })).toHaveCount(0); // slot held while pending
  // Spec 08 AC5: confirmation email in Carla's outbox (PRD §4).
  await page.goto("/outbox");
  await expect(outboxMessageFor(page, bookingPath, "Booking request sent to Ana Souza")).toBeVisible();
  await expect(outboxMessageFor(page, bookingPath, "New booking request from Carla Mendes")).toHaveCount(0); // AC6: not hers
  await logout(page);

  const request = await anaFindsRequest(page, bookingPath);
  await request.getByRole("button", { name: /^Accept / }).click();
  await expect(page.getByRole("list", { name: "Upcoming sessions" }).locator(`a[href="${bookingPath}"]`)).toBeVisible(); // spec 06
  expect(await calendarHits(page, bookingPath)).toBe(1); // spec 06: on the calendar, once
  // Spec 08 AC5: Ana got the new-request email and the accepted email; Carla's confirmation is not in her outbox.
  await page.goto("/outbox");
  await expect(outboxMessageFor(page, bookingPath, "New booking request from Carla Mendes")).toBeVisible();
  await expect(outboxMessageFor(page, bookingPath, "You accepted Carla Mendes's booking")).toBeVisible();
  await expect(outboxMessageFor(page, bookingPath, "Booking request sent to Ana Souza")).toHaveCount(0);
  await page.goto(bookingPath);
  await expect(page.getByRole("heading", { name: "Booking with Carla Mendes" })).toBeVisible(); // other party
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await logout(page);

  await login(page, "carla@demo.test");
  await page.goto(bookingPath);
  await expect(page.getByRole("heading", { name: "Booking with Ana Souza" })).toBeVisible();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByText(/R\$\s75,00 paid/)).toBeVisible();
});

// Negative, spec 04 AC7: declined → client refunded, slot offered again.
test("photographer declines: client sees Declined with a full refund", async ({ page }) => {
  const { bookingPath, label, profileUrl } = await carlaRequestsASession(page);
  await logout(page);

  const request = await anaFindsRequest(page, bookingPath);
  await request.getByRole("button", { name: /^Decline / }).click();
  await request.getByRole("button", { name: /^Confirm decline / }).click();
  await expect(page.getByRole("list", { name: "Booking history" }).locator(`a[href="${bookingPath}"]`)).toContainText("Declined"); // spec 06
  expect(await calendarHits(page, bookingPath)).toBe(0); // spec 06: declined is not on the calendar
  await logout(page);

  await login(page, "carla@demo.test");
  await page.goto(bookingPath);
  await expect(page.getByText("Declined", { exact: true })).toBeVisible();
  await expect(page.getByText(/R\$\s75,00 refunded/)).toBeVisible();
  await page.goto(profileUrl);
  await expect(page.getByRole("link", { name: label })).toBeVisible();
});

// Negative, spec 03 AC6: declined card, nothing created, slot still free.
test("a declined card creates no booking", async ({ page }) => {
  await login(page, "carla@demo.test");
  const { label, profileUrl } = await openFirstFreeSlot(page);
  await fillForm(page, "4000 0000 0000 0002");
  await page.getByRole("button", { name: /deposit and send request$/ }).click();

  await expect(page.getByRole("alert").filter({ hasText: "declined" })).toHaveText(
    "Your card was declined. Nothing was charged.",
  );
  await expect(page).toHaveURL(/\/book\?/);
  await page.goto(profileUrl);
  await expect(page.getByRole("link", { name: label })).toBeVisible();
});

// Spec 05 AC6: cancel a confirmed session 48h+ ahead → full refund, slot free again.
// (The 48-hour boundary itself is unit-tested in refund.test.ts.)
test("client cancels a confirmed session a week ahead and gets the deposit back", async ({ page }) => {
  const { bookingPath, label, profileUrl } = await carlaRequestsASession(page, 7);
  await logout(page);
  const request = await anaFindsRequest(page, bookingPath);
  await request.getByRole("button", { name: /^Accept / }).click();
  await expect(requestsList(page).locator(`a[href="${bookingPath}"]`)).toHaveCount(0); // left Requests
  await logout(page);

  await login(page, "carla@demo.test");
  await page.goto(bookingPath);
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText(/You get a full refund of R\$\s75,00\./)).toBeVisible();
  await page.getByRole("button", { name: "Confirm cancel" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cancelled by the client." })).toHaveText(
    /Cancelled by the client\. Deposit of R\$\s75,00 refunded\./,
  );
  await page.reload(); // still there after a reload
  await expect(page.getByText(/Deposit of R\$\s75,00 refunded/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);
  await page.goto(profileUrl);
  await expect(page.getByRole("link", { name: label })).toBeVisible();
});
