import { expect, test } from "@playwright/test";

// Happy path + permission check. Needs a seeded DB (npm run db:seed).
test("member logs in, creates a task and sees it in the list", async ({ page }) => {
  await page.goto("/tasks");
  await expect(page).toHaveURL(/\/login/); // protected route redirects

  await page.getByLabel("Email").fill("member@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/tasks/new");
  const title = `E2E task ${Date.now()}`;
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByRole("cell", { name: title })).toBeVisible();
});

test("wrong password shows a generic error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("member@demo.test");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Invalid email or password.");
});

test("member does not see admin tasks", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("member@demo.test");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.goto("/tasks");
  await expect(page.getByText("Admin Demo: first task")).toHaveCount(0);
});
