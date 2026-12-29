import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** A signed-in phone browser on the board, with enough cards to scroll. */
async function openBoard(page: Page) {
  const send = (method: "POST" | "PATCH", path: string, data: object, csrf = "") =>
    page.request.fetch(`/api/v1${path}`, { method, data, headers: { "X-CSRF-Token": csrf } });
  const res = await send("POST", "/auth/register", { name: "Touch", email: `touch-${Date.now()}@example.test`, password: "Correct-horse-battery" });
  expect(res.ok()).toBe(true);
  const csrf = (await page.context().cookies()).find((c) => c.name === "mogoj_csrf_token")!.value;
  await send("PATCH", "/auth/profile", { preferences: {} }, csrf); // no welcome tour
  for (let i = 0; i < 12; i++) {
    expect((await send("POST", "/tasks", { title: `Card ${i}` }, csrf)).ok()).toBe(true);
    expect((await send("POST", "/tasks", { title: `Started ${i}`, status: "in_progress" }, csrf)).ok()).toBe(true);
  }
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Kanban" }).click();
  await page.waitForTimeout(600); // the view slides in
  const card = page.getByText("Card 3", { exact: true }).filter({ visible: true }).first();
  // Centered: at the edge of the screen the tab bar covers it
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await card.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  return { touch, x: box.x + 20, y: box.y + box.height / 2 };
}
const taskStatus = async (page: Page) =>
  ((await (await page.request.get("/api/v1/tasks")).json()) as { data: { title: string; status: string }[] }).data.find((t) => t.title === "Card 3")?.status;

test("swiping up on a card scrolls the page and doesn't pick the card up", async ({ page }) => {
  const { touch, x, y } = await openBoard(page);
  const scrolled = () => page.evaluate(() => [...document.querySelectorAll("*")].reduce((sum, el) => sum + el.scrollTop, 0));
  const before = await scrolled();
  await touch("touchStart", x, y);
  for (let i = 1; i <= 10; i++) await touch("touchMove", x, y - i * 20);
  await touch("touchEnd");
  await expect.poll(scrolled).toBeGreaterThan(before + 80);
  expect(await taskStatus(page)).toBe("todo");
});

test("holding a card, then dragging, moves it to the next column", async ({ page }) => {
  const { touch, x, y } = await openBoard(page);
  await touch("touchStart", x, y);
  await page.waitForTimeout(400);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", x + ((365 - x) * i) / 10, y);
    await page.waitForTimeout(30);
  }
  await touch("touchEnd");
  await expect.poll(() => taskStatus(page)).toBe("in_progress");
});
