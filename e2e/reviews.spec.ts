import { expect, test, type Page } from "@playwright/test";
import { E2E_REVIEW_TEXT } from "./cleanup";

// Spec 09. Needs a seeded DB: Diego has a completed, unreviewed session with Ana ("seed:diego-ana-completed")
// and a confirmed upcoming one. e2e/cleanup.ts deletes the review this test writes (and any review on that
// demo session, so a review left there by hand does not break the test).

async function loginAsDiego(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("diego@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/bookings$/);
}

// Main flow: AC4.
test("a client reviews a completed session and it shows on the photographer's profile", async ({ page }) => {
  await loginAsDiego(page);
  await page.getByRole("link", { name: /Ana Souza.*Completed/ }).first().click();
  await expect(page.getByRole("heading", { name: "Review this session" })).toBeVisible();

  await page.getByLabel("4 stars").check();
  await page.getByLabel("Short review (optional)").fill(E2E_REVIEW_TEXT);
  await page.getByRole("button", { name: "Post review" }).click();
  // After posting, the page re-renders: the form is replaced by the review itself (it stays after a reload).
  await expect(page.getByRole("heading", { name: "Your review" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your review" })).toBeVisible();
  await expect(page.getByRole("img", { name: "4 out of 5 stars" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review this session" })).toHaveCount(0); // only once

  await page.goto("/photographers");
  await page.getByRole("link", { name: /Ana Souza/ }).click();
  const review = page.getByRole("list", { name: "Reviews" }).getByRole("listitem").filter({ hasText: E2E_REVIEW_TEXT });
  await expect(review).toContainText("Diego");
  await expect(review).not.toContainText("Rocha"); // first name only (A30)
  await expect(page.getByText(/\d\.\d · \d+ reviews?/)).toBeVisible();
});

// Negative: AC5 — an upcoming confirmed session cannot be reviewed yet.
test("an upcoming booking shows no review form", async ({ page }) => {
  await loginAsDiego(page);
  await page.getByRole("link", { name: /Ana Souza.*Confirmed/ }).first().click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review this session" })).toHaveCount(0);
});
