import { expect, test, type Page } from "@playwright/test";

const visibleText = (page: Page, text: string) => page.getByText(text).filter({ visible: true }).first();

test("a new user signs up, adds a task, still has it after a reload, and can log out and back in", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  const password = "correct-horse-battery";
  const task = `Buy milk ${Date.now()}`;

  await page.goto("/register");
  await page.getByLabel("Name").fill("Eve Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();

  await page.goto("/tasks");
  await page.getByRole("button", { name: "New Task", exact: true }).first().click();
  await page.getByLabel("Task title").fill(task);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(visibleText(page, task)).toBeVisible();

  await page.reload();
  await expect(visibleText(page, task)).toBeVisible();

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);

  // Signed out for real: a private page sends you back to the login form.
  await page.goto("/tasks");
  await expect(page).toHaveURL(/\/login\?from=/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(visibleText(page, task)).toBeVisible();
});
