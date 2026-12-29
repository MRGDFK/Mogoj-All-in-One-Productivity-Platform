import { expect, test, type Page } from "@playwright/test";

const done = (page: Page) => page.getByRole("listitem").filter({ hasText: "(done)" });

for (const [path, label, button] of [
  ["/register", "Password", "Create account"],
  ["/reset-password#token=not-a-real-token", "New password", "Change password"],
] as const) {
  test(`${path}: the checklist ticks off each rule and the match, and a mismatch is not sent`, async ({ page }) => {
    let sent = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && /\/auth\/(register|reset-password)$/.test(r.url())) sent++;
    });
    await page.goto(path);
    const password = page.getByLabel(label, { exact: true });
    const again = page.getByLabel("Type it again");
    const strength = page.getByRole("meter", { name: "Password strength" });
    await expect(page.getByRole("listitem")).toHaveCount(5);

    // Retried: typing can land before the page is interactive
    await expect(async () => {
      await password.fill("");
      await password.fill("abcdefgh");
      await expect(done(page)).toHaveCount(2, { timeout: 500 }); // length, small letter
    }).toPass();
    await password.fill("Abcdefgh");
    await expect(done(page)).toHaveCount(3);
    await password.fill("Abcdefgh!");
    await expect(done(page)).toHaveCount(4);

    await expect(strength).toHaveAttribute("aria-valuetext", "Weak"); // every rule ticked, still easy to guess

    if (path === "/register") {
      await page.getByLabel("Name").fill("Eve");
      await page.getByLabel("Email").fill("eve@example.test");
    }
    await again.fill("Abcdefgh?");
    await expect(done(page)).toHaveCount(4);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText("The two passwords don't match")).toBeVisible();
    expect(sent).toBe(0);

    await again.fill("Abcdefgh!");
    await expect(done(page)).toHaveCount(5);
    await expect(page.getByText("The two passwords don't match")).toBeHidden();

    await password.fill("Correct-horse-battery");
    await expect(strength).toHaveAttribute("aria-valuetext", "Strong");
  });
}
