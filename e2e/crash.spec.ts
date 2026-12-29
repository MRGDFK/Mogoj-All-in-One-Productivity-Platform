import { expect, test } from "@playwright/test";

test("a crashed page offers another try, keeps the sidebar, and reports the crash without the user's words", async ({ page }) => {
  // Stand-in for Sentry: the test build's DSN points at this site.
  const reports: string[] = [];
  await page.route("**/api/1/envelope/**", (route) => {
    reports.push(route.request().postData() ?? "");
    return route.fulfill({ json: {} });
  });
  const email = `crash-${Date.now()}@example.test`;
  const signUp = await page.request.post("/api/v1/auth/register", { data: { name: "Crash", email, password: "Correct-horse-battery" } });
  const userId = ((await signUp.json()) as { data: { id: string } }).data.id;

  // An entry without its day, so drawing it throws. Nothing else in the app reads it.
  let broken = true;
  await page.route(/\/api\/v1\/journal(\?|$)/, (route) =>
    broken ? route.fulfill({ json: { success: true, message: "", data: [{ preview: "Buy ring" }] } }) : route.continue(),
  );
  await page.goto("/logbook?private=search");
  await page.getByRole("button", { name: "Skip tour" }).click();

  await expect(page.getByText("Something went wrong")).toBeVisible();
  await expect(page.getByRole("link", { name: "Projects" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Report a problem" })).toHaveAttribute("href", /^mailto:/);
  await expect.poll(() => reports.length).toBeGreaterThan(0);
  const sent = reports.join("\n");
  expect(sent).toContain(userId);
  for (const secret of ["Buy ring", email, "private=search"]) expect(sent).not.toContain(secret);

  broken = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
});
