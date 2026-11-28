import { expect, test } from "@playwright/test";

// Spec 07. Needs a seeded DB: Carla has upcoming bookings with Ana (pending or confirmed, depending on what
// was done by hand since the seed), so the test reads the status instead of assuming it.

// Main flow: AC4 + AC6 — the client's link works logged out, shows no phone, and is noindex/no-referrer.
test("the share link shows the booking to someone who is not logged in", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("carla@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/bookings$/);

  await page.getByRole("list").first().getByRole("link", { name: /Ana Souza.*(Pending|Confirmed)/ }).first().click();
  await expect(page.getByRole("heading", { name: "Share link" })).toBeVisible();
  const sharePath = await page.getByRole("link", { name: /^\/booking\// }).getAttribute("href");
  expect(sharePath).toMatch(/^\/booking\/[A-Za-z0-9_-]{32}$/);
  const phone = (await page.getByText(/\+55\d+/).first().textContent())?.match(/\+55\d+/)?.[0];
  expect(phone).toBeTruthy();
  const address = (await page.locator("dt", { hasText: "Location" }).locator("+ dd").textContent())?.trim();
  expect(address).toBeTruthy();
  const status = (await page.locator("dt", { hasText: "Status" }).locator("+ dd strong").textContent())?.trim();
  expect(["Pending", "Confirmed"]).toContain(status);

  // A fresh browser context: no cookies, i.e. a family member or venue opening the link.
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  const res = await v.goto(sharePath!);
  expect(res?.status()).toBe(200);
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  expect(res?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(v.getByRole("heading", { name: "Photo session with Ana Souza" })).toBeVisible();
  await expect(v.getByText(status!, { exact: true })).toBeVisible();
  await expect(v.getByText(address!, { exact: true })).toBeVisible();
  await expect(v.getByText(phone!)).toHaveCount(0); // DEV-2: no phone
  await expect(v.getByText("Carla Mendes")).toHaveCount(0); // A28: no client name
  await expect(v.getByText(/R\$/)).toHaveCount(0); // no money

  // The private list is still private for the same visitor.
  await v.goto("/bookings");
  await expect(v).toHaveURL(/\/login$/);
  await visitor.close();
});

// Negative: AC5 — a made-up token is a plain 404.
test("a made-up share token shows the not-found page", async ({ page }) => {
  const res = await page.goto(`/booking/${"x".repeat(32)}`);
  expect(res?.status()).toBe(404);
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  expect(res?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.getByRole("heading", { name: /Photo session/ })).toHaveCount(0);
});
