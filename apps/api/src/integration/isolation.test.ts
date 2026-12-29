import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Router } from "express";
import { close, prisma, signUp, type Method, type TestUser } from "./testApi.js";

// One user must never read, change, delete or link to another user's data.
const { apiRouter } = await import("../routes/index.js");
const routers: Record<string, Router> = {
  areas: (await import("../modules/areas/area.routes.js")).areaRouter,
  projects: (await import("../modules/projects/project.routes.js")).projectRouter,
  tasks: (await import("../modules/tasks/task.routes.js")).taskRouter,
  resources: (await import("../modules/resources/resource.routes.js")).resourceRouter,
  notes: (await import("../modules/notes/note.routes.js")).noteRouter,
  inbox: (await import("../modules/inbox/inbox.routes.js")).inboxRouter,
  journal: (await import("../modules/journal/journal.routes.js")).journalRouter,
  // No record ids in their paths; listed so the "every router is known" check below stays complete.
  auth: (await import("../modules/auth/auth.routes.js")).authRouter,
  dashboard: (await import("../modules/dashboard/dashboard.routes.js")).dashboardRouter,
  search: (await import("../modules/search/search.routes.js")).searchRouter,
};

const SECRET = "alice-private";
const DAY = "2026-03-04";

async function createRecords(user: TestUser, label: string) {
  const make = async (path: string, body: object) => {
    const res = await user.as("POST", path, body);
    assert.equal(res.status, 201, `${path}: ${res.text}`);
    return res.data.id as string;
  };
  const clientId = crypto.randomUUID();
  const area = await make("/areas", { name: `${label} area` });
  const project = await make("/projects", { areaId: area, name: `${label} project`, clientId });
  const task = await make("/tasks", { title: `${label} task`, projectId: project, clientId });
  const subtask = await make(`/tasks/${task}/subtasks`, { title: `${label} subtask` });
  const resource = await make("/resources", { title: `${label} resource`, type: "note", projectIds: [project], clientId, tags: [{ name: `${label} tag`, color: "red" }] });
  const note = await make("/notes", { title: `${label} note`, projectId: project });
  const inbox = await make("/inbox", { title: `${label} inbox`, clientId });
  const saved = await user.as("PUT", `/journal/day/${DAY}`, { highlight: `${label} journal` });
  assert.equal(saved.status, 200, saved.text);
  return { clientId, area, project, task, subtask, resource, note, inbox, journal: saved.data.id as string };
}

/** Every row a user owns, to prove nothing about them changed. */
async function snapshot(userId: string) {
  const where = { userId };
  const orderBy = { id: "asc" } as const;
  return JSON.stringify(
    await Promise.all([
      prisma.area.findMany({ where, orderBy }),
      prisma.project.findMany({ where, orderBy }),
      prisma.task.findMany({ where, orderBy }),
      prisma.workLog.findMany({ where, orderBy }),
      prisma.resource.findMany({
        where,
        orderBy,
        include: { projects: { select: { id: true } }, areas: { select: { id: true } }, tasks: { select: { id: true } }, tags: true },
      }),
      prisma.note.findMany({ where, orderBy }),
      prisma.inboxItem.findMany({ where, orderBy }),
      prisma.journalEntry.findMany({ where, orderBy }),
      prisma.activityLog.findMany({ where, orderBy }),
      prisma.user.findUnique({ where: { id: userId } }),
    ]),
  );
}

let alice: TestUser;
let bob: TestUser;
let hers: Awaited<ReturnType<typeof createRecords>>;
let his: Awaited<ReturnType<typeof createRecords>>;
let untouched: string;

before(async () => {
  [alice, bob] = await Promise.all([signUp(SECRET), signUp("bob")]);
  [hers, his] = await Promise.all([createRecords(alice, SECRET), createRecords(bob, "bob")]);
  untouched = await snapshot(alice.id);
});
after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: [alice?.id, bob?.id].filter(Boolean) } } });
  await close();
});

type Records = typeof hers;
// Bodies are valid, so the only reason to refuse is that the record belongs to someone else.
const byId: [Method, string, keyof Records, object?][] = [
  ["GET", "/areas/:id", "area"],
  ["GET", "/areas/:id/dashboard", "area"],
  ["PATCH", "/areas/:id", "area", { name: "taken over" }],
  ["DELETE", "/areas/:id", "area"],
  ["GET", "/projects/:id", "project"],
  ["GET", "/projects/:id/kanban", "project"],
  ["PATCH", "/projects/:id", "project", { name: "taken over" }],
  ["DELETE", "/projects/:id", "project"],
  ["GET", "/tasks/:id", "task"],
  ["PATCH", "/tasks/:id", "task", { title: "taken over" }],
  ["DELETE", "/tasks/:id", "task"],
  ["GET", "/tasks/:id/subtasks", "task"],
  ["POST", "/tasks/:id/subtasks", "task", { title: "planted" }],
  ["POST", "/tasks/:id/worklogs", "task", { body: "planted" }],
  ["GET", "/resources/:id", "resource"],
  ["PATCH", "/resources/:id", "resource", { title: "taken over" }],
  ["DELETE", "/resources/:id", "resource"],
  ["GET", "/notes/:id", "note"],
  ["PATCH", "/notes/:id", "note", { title: "taken over" }],
  ["DELETE", "/notes/:id", "note"],
  ["PATCH", "/inbox/:id", "inbox", { title: "taken over" }],
  ["POST", "/inbox/:id/process", "inbox", { target: "discard" }],
  ["DELETE", "/inbox/:id", "inbox"],
  ["DELETE", "/journal/:id", "journal"],
];

for (const [method, path, kind, body] of byId) {
  test(`${method} ${path} answers 404 for someone else's ${kind} and changes nothing`, async () => {
    const res = await bob.as(method, path.replace(":id", hers[kind]), body);
    assert.equal(res.status, 404, res.text);
    assert.ok(!res.text.includes(SECRET));
    assert.equal(await snapshot(alice.id), untouched);
  });
}

test("every route that takes a record id is covered above", () => {
  // Fails when someone adds a router or an :id route without an isolation case.
  assert.equal((apiRouter as Router).stack.length, Object.keys(routers).length, "a router is missing from `routers`");
  const found = Object.entries(routers).flatMap(([name, router]) =>
    router.stack.flatMap(({ route }) =>
      route?.path.includes(":id")
        ? Object.keys((route as unknown as { methods: Record<string, boolean> }).methods).map((m) => `${m.toUpperCase()} /${name}${route.path}`)
        : [],
    ),
  );
  assert.deepEqual(found.sort(), byId.map(([method, path]) => `${method} ${path}`).sort());
});

const links: [string, Method, (own: Records, target: Records) => string, (target: Records) => object][] = [
  ["a project in an area", "POST", () => "/projects", (t) => ({ name: "x", areaId: t.area })],
  ["a project moved to an area", "PATCH", (o) => `/projects/${o.project}`, (t) => ({ areaId: t.area })],
  ["a task in a project", "POST", () => "/tasks", (t) => ({ title: "x", projectId: t.project })],
  ["a task in an area", "POST", () => "/tasks", (t) => ({ title: "x", areaId: t.area })],
  ["a task under a parent", "POST", () => "/tasks", (t) => ({ title: "x", parentTaskId: t.task })],
  ["a task moved to a project", "PATCH", (o) => `/tasks/${o.task}`, (t) => ({ projectId: t.project })],
  ["a task moved to an area", "PATCH", (o) => `/tasks/${o.task}`, (t) => ({ projectId: null, areaId: t.area })],
  ["a resource on a project", "POST", () => "/resources", (t) => ({ title: "x", type: "note", projectIds: [t.project] })],
  ["a resource on an area", "POST", () => "/resources", (t) => ({ title: "x", type: "note", areaIds: [t.area] })],
  ["a resource on a task", "POST", () => "/resources", (t) => ({ title: "x", type: "note", taskIds: [t.task] })],
  ["a resource relinked to a project", "PATCH", (o) => `/resources/${o.resource}`, (t) => ({ projectIds: [t.project] })],
  ["a resource relinked to an area", "PATCH", (o) => `/resources/${o.resource}`, (t) => ({ areaIds: [t.area] })],
  ["a resource relinked to a task", "PATCH", (o) => `/resources/${o.resource}`, (t) => ({ taskIds: [t.task] })],
  ["a note on a project", "POST", () => "/notes", (t) => ({ title: "x", projectId: t.project })],
  ["a note on an area", "POST", () => "/notes", (t) => ({ title: "x", areaId: t.area })],
  ["a note on a resource", "POST", () => "/notes", (t) => ({ title: "x", resourceId: t.resource })],
  ["a note moved to a resource", "PATCH", (o) => `/notes/${o.note}`, (t) => ({ resourceId: t.resource })],
  ["an inbox item for a project", "POST", () => "/inbox", (t) => ({ title: "x", projectId: t.project })],
  ["an inbox item for an area", "POST", () => "/inbox", (t) => ({ title: "x", areaId: t.area })],
];

for (const [name, method, path, body] of links) {
  test(`${name}: your own is accepted, someone else's is refused`, async () => {
    const foreign = await bob.as(method, path(his, hers), body(hers));
    assert.equal(foreign.status, 400, foreign.text);
    assert.equal(await snapshot(alice.id), untouched);
    // The same body with his own ids works, so the 400 above was about ownership.
    const own = await bob.as(method, path(his, his), body(his));
    assert.ok(own.status < 300, own.text);
  });
}

for (const [target, ref] of [["task", "project"], ["task", "area"], ["project", "area"], ["resource", "project"], ["resource", "area"]] as const) {
  test(`processing an inbox item into a ${target} refuses someone else's ${ref}`, async () => {
    const { data: item } = await bob.as("POST", "/inbox", { title: "to process" });
    const process = (records: Records) => bob.as("POST", `/inbox/${item.id}/process`, { target, [`${ref}Id`]: records[ref] });
    const foreign = await process(hers);
    assert.equal(foreign.status, 400, foreign.text);
    assert.equal(await snapshot(alice.id), untouched);
    const own = await process(his);
    assert.equal(own.status, 200, own.text);
  });
}

test("lists, search, dashboards and the journal never include someone else's data", async () => {
  const paths = [
    "/auth/me", "/areas", "/projects", "/tasks", "/resources", "/notes", "/inbox", "/journal", `/journal/day/${DAY}`,
    "/dashboard?activityLimit=100&recentResourcesLimit=50", "/dashboard/throughput", `/search?q=${SECRET}`,
    `/projects?areaId=${hers.area}`, `/tasks?projectId=${hers.project}`, `/tasks?areaId=${hers.area}`, `/tasks?q=${SECRET}`,
    `/resources?projectId=${hers.project}`, `/resources?areaId=${hers.area}`, `/resources?q=${SECRET}`,
    `/notes?projectId=${hers.project}`, `/notes?resourceId=${hers.resource}`,
  ];
  const ids = Object.values(hers);
  for (const path of paths) {
    const res = await bob.as("GET", path);
    assert.equal(res.status, 200, `${path}: ${res.text}`);
    assert.ok(!res.text.includes(SECRET), `${path} leaked a title`);
    assert.ok(!ids.some((id) => res.text.includes(id)), `${path} leaked an id`);
  }
  // Control: the same searches do find the data for its owner.
  assert.ok((await alice.as("GET", `/search?q=${SECRET}`)).text.includes(hers.task));
});

test("reusing someone else's clientId creates your own record instead of returning theirs", async () => {
  const mine = crypto.randomUUID();
  const theirs = await alice.as("POST", "/inbox", { title: SECRET, clientId: mine });
  const res = await bob.as("POST", "/inbox", { title: "bob capture", clientId: mine });
  assert.equal(res.status, 201, res.text);
  assert.notEqual(res.data.id, theirs.data.id);
  assert.equal(res.data.title, "bob capture");
});

test("nothing is readable without signing in", async () => {
  const { send } = await import("./testApi.js");
  for (const path of ["/areas", "/projects", "/tasks", "/resources", "/notes", "/inbox", "/journal", "/dashboard", "/search?q=a", "/auth/me"]) {
    assert.equal((await send("GET", path)).status, 401, path);
  }
});
