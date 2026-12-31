import { expect, type Page } from "@playwright/test";

/** Noon UTC, some days from today, the way due dates are stored */
const noon = (days: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + days, 12)).toISOString();
};

/**
 * A signed-in browser with one project, four months long, that has enough tasks to make its page scroll.
 * They are due over three days, except the last one, which has no date.
 */
export async function openApp(page: Page) {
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
  const projectId = await created("/projects", { name: "Launch", areaId, startDate: noon(-60), endDate: noon(60) });
  for (let i = 0; i < 12; i++) {
    expect((await send("POST", "/tasks", { title: `Task ${i}`, projectId, ...(i < 11 && { dueDate: noon(i % 3) }) }, csrf)).ok()).toBe(true);
  }
  return projectId;
}
