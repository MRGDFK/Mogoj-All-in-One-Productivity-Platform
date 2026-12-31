import { expect, test, type Page } from "@playwright/test";
import { openApp } from "./openApp";

const pick = (page: Page, name: string) => page.locator("main button[aria-pressed]").filter({ hasText: new RegExp(`^${name}`) }).first();

/**
 * Switches the view and counts the items that travel, and those only one of the two views shows.
 * `astray`: how far any of them reached over the sidebar or off the page (px).
 */
async function flying(page: Page, name: string) {
  return pick(page, name).evaluate(async (el: HTMLElement) => {
    const seen = new Map<string, Set<string>>();
    const page = document.querySelector("main")!.getBoundingClientRect();
    let astray = 0;
    el.click();
    const start = performance.now();
    while (performance.now() - start < 1000) {
      await new Promise(requestAnimationFrame);
      for (const a of document.getAnimations()) {
        const part = /^::view-transition-(old|new)\((morph-\d+)\)/.exec((a.effect as KeyframeEffect).pseudoElement ?? "");
        if (!part) continue;
        seen.set(part[2]!, (seen.get(part[2]!) ?? new Set()).add(part[1]!));
        const box = getComputedStyle(document.documentElement, `::view-transition-group(${part[2]})`);
        const left = new DOMMatrixReadOnly(box.transform).m41;
        const width = parseFloat(box.width);
        if (width) astray = Math.max(astray, page.left - left, left + width - page.right); // "auto" once it has landed
      }
    }
    const both = [...seen.values()].filter((sides) => sides.size === 2).length;
    return { both, one: seen.size - both, astray };
  });
}

/** How many views are hidden, and whether anything is left over from the animation */
const settled = (page: Page) =>
  page.evaluate(() => ({
    hidden: [...document.querySelectorAll("main [inert]")].length,
    left: document.querySelectorAll('main [style*="view-transition"], main [style*="content-visibility"]').length,
  }));

test("tasks travel between the views, and quick switching ends on the last one", async ({ page }) => {
  await openApp(page);
  await page.goto("/tasks");
  await expect(page.locator("main li[data-morph]").first()).toBeVisible();
  await page.waitForTimeout(700); // the page slides in

  for (const view of ["Kanban", "Cards", "Timeline", "List", "Calendar"]) {
    const { both, astray } = await flying(page, view);
    expect(both, `${view}: nothing moved`).toBeGreaterThan(0);
    expect(astray, `${view}: left the page`).toBe(0);
    expect(await settled(page), view).toEqual({ hidden: 4, left: 0 });
  }

  for (const view of ["List", "Kanban", "Cards", "List"]) await pick(page, view).click({ delay: 0 });
  await page.waitForTimeout(900);
  expect(await settled(page)).toEqual({ hidden: 4, left: 0 });
  await page.getByRole("button", { name: "Task 0", exact: true }).first().click(); // the list takes clicks again
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a project whose bar runs past the timeline's edges still travels", async ({ page }) => {
  await openApp(page);
  await page.goto("/projects");
  await expect(page.locator("main article[data-morph]")).toBeVisible();
  await page.waitForTimeout(700);
  for (const view of ["Timeline", "Kanban", "Timeline", "List", "Cards"]) {
    expect(await flying(page, view), view).toEqual({ both: 1, one: 0, astray: 0 });
    expect(await settled(page), view).toEqual({ hidden: 3, left: 0 });
  }
});

test("with reduced motion the view changes at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page);
  await page.goto("/tasks");
  await expect(page.locator("main li[data-morph]").first()).toBeVisible();
  expect(await flying(page, "Kanban")).toEqual({ both: 0, one: 0, astray: 0 });
  await expect(page.locator("main [data-morph][aria-roledescription=sortable]").first()).toBeInViewport();
});
