import { expect, test, type Page } from "@playwright/test";
import { addDays, formatDate, localDateOf, weekdayOf } from "../src/lib/time";

// Spec 02. Needs a seeded DB. Self-contained: blocks its own date and restores Ana's bio.

async function login(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
}

// A Monday at least 14 days out: clear of the seed's demo blocked date (seed day + 3).
// Ana works Mon–Sat, so the Tuesday after it must have free times.
function nextMonday(): string {
  let d = addDays(localDateOf(new Date()), 14);
  while (weekdayOf(d) !== 1) d = addDays(d, 1);
  return d;
}

const day = (page: Page, date: string) =>
  page.locator("li", { has: page.getByRole("heading", { name: formatDate(date) }) });

// Main flow: AC5 (public list + profile with slots; a blocked date shows no slots), AC1 (profile saves).
test("visitor sees Ana's free times; Ana blocks a date and edits her profile", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/photographers$/);
  await page.getByRole("link", { name: /Ana Souza/ }).click();
  await expect(page.getByRole("heading", { name: "Ana Souza" })).toBeVisible();
  await expect(page.getByText("R$ 250,00", { exact: false })).toBeVisible();
  await expect(page.getByRole("list", { name: /^Free times on / }).first()).toBeVisible();
  const publicUrl = new URL(page.url()).pathname;

  await page.getByRole("link", { name: "Log in" }).click();
  await login(page, "ana@demo.test");

  // Block a working day, check the public page, then unblock it.
  const monday = nextMonday();
  await page.getByRole("link", { name: "Availability" }).click();
  await page.getByLabel("Date to block").fill(monday);
  await page.getByRole("button", { name: "Block date" }).click();
  await expect(page.getByRole("status")).toHaveText("Date blocked.");

  await page.goto(`${publicUrl}?length=60&from=${monday}`);
  await expect(day(page, monday).getByText("No free times")).toBeVisible();
  await expect(day(page, addDays(monday, 1)).getByRole("list", { name: /^Free times on / })).toBeVisible();

  await page.goto("/dashboard/availability");
  await page.getByRole("button", { name: `Unblock ${monday}` }).click();
  await expect(page.getByRole("button", { name: `Unblock ${monday}` })).toHaveCount(0);

  // Edit the bio, check it persists, then restore the demo text.
  await page.getByRole("link", { name: "Profile" }).click();
  const original = await page.getByLabel("Bio").inputValue();
  const bio = `${original} (E2E)`;
  await page.getByLabel("Bio").fill(bio);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  await page.reload();
  await expect(page.getByLabel("Bio")).toHaveValue(bio);
  await page.getByLabel("Bio").fill(original);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
});

// Negative: AC6, an incomplete photographer is not listed.
test("a new photographer without a profile is not listed", async ({ page }) => {
  const name = `New Photog ${Date.now()}`;
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(`photog-${Date.now()}@demo.test`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByLabel(/^Photographer/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/photographers");
  await expect(page.getByRole("link", { name: /Ana Souza/ })).toBeVisible();
  await expect(page.getByRole("main").getByText(name)).toHaveCount(0); // header shows the logged-in name
});
