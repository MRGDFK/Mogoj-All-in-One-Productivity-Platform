import { expect, test, type Page } from "@playwright/test";

/** A signed-in browser with one project that has enough tasks to make its page scroll. */
async function openApp(page: Page) {
  const send = (method: "POST" | "PATCH", path: string, data: object, csrf = "") =>
    page.request.fetch(`/api/v1${path}`, { method, data, headers: { "X-CSRF-Token": csrf } });
  const res = await send("POST", "/auth/register", {
    name: "Pill",
    email: `pill-${Date.now()}-${Math.round(Math.random() * 1e6)}@example.test`,
    password: "Correct-horse-battery",
  });
  expect(res.ok()).toBe(true);
  const csrf = (await page.context().cookies()).find((c) => c.name === "mogoj_csrf_token")!.value;
  await send("PATCH", "/auth/profile", { preferences: {} }, csrf); // no welcome tour
  const created = async (path: string, data: object) =>
    ((await (await send("POST", path, data, csrf)).json()) as { data: { id: string } }).data.id;
  const areaId = await created("/areas", { name: "Work" });
  const projectId = await created("/projects", { name: "Launch", areaId });
  for (let i = 0; i < 12; i++) {
    expect((await send("POST", "/tasks", { title: `Task ${i}`, projectId }, csrf)).ok()).toBe(true);
  }
  return projectId;
}

/** Taps an option and follows the pill frame by frame: its distance from the switcher's top, and from the option at the end. */
async function tap(page: Page, name: RegExp) {
  const button = page.locator("main button[aria-pressed]").filter({ hasText: name }).first();
  return button.evaluate(async (el: HTMLElement) => {
    const group = el.parentElement!;
    const pill = group.querySelector("[data-pill]")!;
    const tops: number[] = [];
    const lefts: number[] = [];
    el.click();
    const start = performance.now();
    while (performance.now() - start < 800) {
      await new Promise(requestAnimationFrame);
      const p = pill.getBoundingClientRect();
      const g = group.getBoundingClientRect();
      tops.push(p.top - g.top);
      lefts.push(Math.round(p.left - g.left));
    }
    const end = pill.getBoundingClientRect();
    const target = el.getBoundingClientRect();
    return {
      drift: Math.max(...tops) - Math.min(...tops),
      steps: new Set(lefts).size,
      off: Math.abs(end.left - target.left) + Math.abs(end.width - target.width),
    };
  });
}

for (const [width, height] of [[320, 640], [1280, 800]] as const) {
  test(`the switcher pill glides sideways only, even when the page scrolls or changes height (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const id = await openApp(page);
    const pages: [string, RegExp[]][] = [
      [`/projects/${id}`, [/^Notes/, /^Resources/, /^Tasks/]],
      ["/inbox", [/^Processed/, /^Unprocessed/]],
      ["/", [/^Areas/, /^Resources/, /^Tasks/]],
      ["/my-day", [/^Activity/, /^Streak/]],
    ];
    for (const [path, options] of pages) {
      await page.goto(path);
      const first = page.locator("main button[aria-pressed]").filter({ hasText: options[0] }).first();
      await expect(first).toBeVisible();
      await page.waitForTimeout(700); // the page slides in
      for (const option of options) {
        await page.locator("main").evaluate((el) => el.scrollTo(0, el.scrollHeight));
        const { drift, steps, off } = await tap(page, option);
        expect(drift, `${path} ${option}: moved up or down`).toBeLessThan(1);
        expect(steps, `${path} ${option}: jumped instead of gliding`).toBeGreaterThan(3);
        expect(off, `${path} ${option}: ended beside its option`).toBeLessThan(2);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    }
  });
}
