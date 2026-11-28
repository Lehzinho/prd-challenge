import { expect, test } from "@playwright/test";

// Spec 01. Needs a seeded DB (npm run db:seed).

// Main flow: AC9 (anonymous redirected), AC1 (client signup → /bookings), AC6 (seeded photographer → /dashboard).
test("new client signs up, then a seeded photographer logs in", async ({ page }) => {
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("link", { name: "Create one" }).click();
  await page.getByLabel("Name").fill("E2E Client");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@demo.test`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByLabel(/^Client/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/bookings$/);
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill("ana@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

// Negative / permission: AC8.
test("a client cannot open the photographer dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("carla@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/bookings$/);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/bookings$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
});
