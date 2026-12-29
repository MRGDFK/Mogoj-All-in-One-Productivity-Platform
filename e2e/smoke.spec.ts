import { expect, test, type Page } from "@playwright/test";

const visibleText = (page: Page, text: string) => page.getByText(text).filter({ visible: true }).first();

test("a new user signs up, adds a task, still has it after a reload, and can log out, come back and delete the account", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  const password = "Correct-horse-battery";
  const task = `Buy milk ${Date.now()}`;

  await page.goto("/register");
  await page.getByLabel("Name").fill("Eve Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  // Leaving before this is saved would bring the tour back on the next page.
  const tourSaved = page.waitForResponse((r) => r.url().endsWith("/auth/profile") && r.ok());
  await page.getByRole("button", { name: "Skip tour" }).click();
  await tourSaved;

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

  await page.goto("/settings");
  await expect(page.getByText("Confirm your email so you can reset")).toBeVisible();
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirm = page.getByRole("button", { name: "Delete my account" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/to confirm/).fill(email);
  await confirm.click();
  await expect(page.getByRole("link", { name: /Download/ }).first()).toBeVisible(); // the signed-out landing page

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
});
