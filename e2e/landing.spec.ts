import { expect, test } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("the landing page's demos work without an account", async ({ page }) => {
  await page.goto("/");

  // Thoughts: a click files one with its reason, a drag onto the wrong place still ends up in the right one
  await page.getByRole("button", { name: "Put away: Pasta recipe" }).click();
  await expect(page.getByText("You'll want it again, so it's a resource.")).toBeVisible();
  const from = (await page.getByRole("button", { name: "Put away: 2025 tax papers" }).boundingBox())!;
  const to = (await page.getByText("Projects", { exact: true }).first().boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText("Not quite. Done, but worth keeping.")).toBeVisible();
  const loose = page.getByRole("button", { name: /^Put away: / });
  while (await loose.count()) await loose.first().press("Enter");
  await expect(page.getByText("All seven put away")).toBeVisible();
  await page.getByRole("button", { name: "Again" }).click();
  await expect(loose).toHaveCount(7);

  // Capture: the app's own parser reads what is typed, and Enter files the clean title
  const field = page.getByLabel("Try Quick Capture");
  await field.scrollIntoViewIfNeeded();
  await field.click();
  await field.fill("Send the invoice tomorrow 9am !critical @Northwind rebrand");
  await expect(page.getByText("Critical", { exact: true })).toBeVisible();
  await expect(page.getByText("Clients", { exact: true }).first()).toBeVisible();
  await field.press("Enter");
  await expect(page.getByText("Send the invoice", { exact: true })).toBeVisible();
  await expect(field).toHaveValue("");

  // Views: a task finished on the board is finished in the list
  await page.getByRole("button", { name: "Review homepage copy, In progress. Move to Done" }).click();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review homepage copy, Done. Move to To do" })).toBeVisible();
});

test("the landing page fits a phone without scrolling sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
