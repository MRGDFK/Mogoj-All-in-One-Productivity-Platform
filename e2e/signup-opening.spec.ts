import { expect, test, type Page } from "@playwright/test";

const answer = (page: Page, status: () => object) =>
  page.route("**/auth/signup-status", (route) => route.fulfill({ json: { success: true, message: "", data: status() } }));

test("before the opening the page names the day, and turns into the form when signup opens", async ({ page }) => {
  const opensAt = "2027-01-01T00:00:00+06:00";
  let open = false;
  await page.clock.install({ time: new Date("2026-12-31T17:50:00Z") });
  await answer(page, () => (open ? { open: true, opensAt: null } : { open: false, opensAt }));

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Opens January 1" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveCount(0);

  open = true;
  await page.clock.runFor("10:05");
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("signup switched off says so without promising a date", async ({ page }) => {
  await answer(page, () => ({ open: false, opensAt: null }));
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Signup is closed" })).toBeVisible();
});

test("when the check fails, the form is still there", async ({ page }) => {
  await page.route("**/auth/signup-status", (route) => route.abort());
  await page.goto("/register");
  await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
});
