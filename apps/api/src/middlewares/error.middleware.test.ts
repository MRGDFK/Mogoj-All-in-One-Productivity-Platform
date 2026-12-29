import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";

// A stand-in for Sentry that keeps what it is sent. Nothing leaves this machine.
const reports: string[] = [];
const sentry = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    reports.push(body);
    res.end("{}");
  });
});
const listen = async (server: Server) => {
  server.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return (server.address() as AddressInfo).port;
};

let server: Server;
let base: string;
before(async () => {
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${await listen(sentry)}/1`;
  const { errorMiddleware } = await import("./error.middleware.js");
  const { ApiError } = await import("../utils/ApiError.js");
  const app = express();
  app.use(express.json());
  app.post("/tasks", (req) => {
    req.user = { id: "user-1" };
    if (req.body.missing) throw new ApiError(404, "Task not found");
    throw new Error(`Couldn't save "${req.body.title}" for sam@example.test`);
  });
  app.use(errorMiddleware);
  server = createServer(app);
  base = `http://127.0.0.1:${await listen(server)}`;
});
after(() => {
  server.close();
  sentry.close();
});
beforeEach(() => void (reports.length = 0));

const post = (body: string) =>
  fetch(`${base}/tasks?q=private-search`, { method: "POST", body, headers: { "Content-Type": "application/json", Cookie: "session=private-cookie" } });

test("a crash is reported before the reply goes out, because the server may pause right after it", async () => {
  const res = await post(JSON.stringify({ title: "Buy ring" }));
  assert.equal(res.status, 500);
  assert.equal(reports.length, 1);
  assert.match(reports[0]!, /user-1/);
  assert.match(reports[0]!, /POST \/tasks/);
});

test("the report has nothing the user wrote and nothing that identifies them beyond their ID", async () => {
  await post(JSON.stringify({ title: "Buy ring" }));
  assert.equal(reports.length, 1);
  for (const secret of ["Buy ring", "sam@example.test", "private-search", "private-cookie", "127.0.0.1:"]) {
    // The DSN itself holds the collector's address, so look past the envelope's first line.
    assert.ok(!reports[0]!.split("\n").slice(1).join("\n").includes(secret), `leaked ${secret}`);
  }
});

test("expected errors are not reported", async () => {
  assert.equal((await post(JSON.stringify({ missing: true }))).status, 404);
  assert.equal(reports.length, 0);
});

test("a malformed request is the sender's mistake: 400, not a crash report", async () => {
  assert.equal((await post("{nope")).status, 400);
  assert.equal(reports.length, 0);
});
