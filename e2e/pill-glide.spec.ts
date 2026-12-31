import { expect, test, type Page } from "@playwright/test";
import { openApp } from "./openApp";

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
