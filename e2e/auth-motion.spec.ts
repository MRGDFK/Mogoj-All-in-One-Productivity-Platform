import { expect, test, type Locator, type Page } from "@playwright/test";

const left = async (el: Locator) => (await el.boundingBox())!.x;

/** The backdrop's Projects piece: its box closes in on the panel as the mark comes together. */
const piece = (page: Page) => page.locator("svg g").first();

async function ready(page: Page, path: string, button: string) {
  await page.goto(path);
  const submit = page.getByRole("button", { name: button });
  await expect(submit).toBeVisible();
  return { submit, rest: (await submit.boundingBox())! };
}

for (const [path, button] of [
  ["/login", "Log in"],
  ["/register", "Create account"],
  ["/forgot-password", "Send reset link"],
  ["/reset-password#token=not-a-real-token", "Change password"],
  ["/verify-email", "Open Mogoj"], // without a token: the "link is incomplete" state
] as const) {
  test(`${path}: the button leans towards the mouse and settles when it leaves`, async ({ page }) => {
    const { submit, rest } = await ready(page, path, button);
    const y = rest.y + rest.height / 2;

    // Polled with a fresh move each time: the first one can land before the page is interactive.
    await expect(async () => {
      await page.mouse.move(rest.x + rest.width - 6, y);
      await page.mouse.move(rest.x + rest.width - 5, y);
      expect(await left(submit)).toBeGreaterThan(rest.x + 5);
    }).toPass();

    await page.mouse.move(rest.x + 5, y);
    await expect.poll(() => left(submit)).toBeLessThan(rest.x - 5);

    await page.mouse.move(5, 5);
    await expect.poll(async () => Math.abs((await left(submit)) - rest.x)).toBeLessThan(0.5);
  });
}

test("the mark closes up as the form becomes valid", async ({ page }) => {
  await ready(page, "/login", "Log in");
  const loose = await left(piece(page));
  await page.getByLabel("Email").fill("eve@example.test");
  await page.getByLabel("Password", { exact: true }).fill("anything");
  await expect.poll(() => left(piece(page))).toBeGreaterThan(loose + 30);
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the button stays put and still works", async ({ page }) => {
    const { submit, rest } = await ready(page, "/login", "Log in");
    await page.mouse.move(rest.x + rest.width - 5, rest.y + rest.height / 2, { steps: 5 });
    await page.waitForTimeout(400);
    expect(Math.abs((await left(submit)) - rest.x)).toBeLessThan(0.5);
    await submit.click();
    await expect(page.getByLabel("Email")).toBeFocused(); // the browser points at the empty required field
  });
});
