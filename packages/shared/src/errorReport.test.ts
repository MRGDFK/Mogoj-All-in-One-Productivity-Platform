import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanErrorReport } from "./errorReport";
import { CONTACT_EMAIL, reportProblemUrl } from "./support";

const report = (type: string, value: string) => cleanErrorReport({ exception: { values: [{ type, value }] } }).exception!.values![0]!.value;

test("a report keeps the user's ID and drops everything else about them", () => {
  const event = cleanErrorReport({
    user: { id: "u1", email: "sam@example.test", ip_address: "1.2.3.4", username: "Sam" },
    breadcrumbs: [{ message: "clicked Buy ring" }],
    extra: { title: "Buy ring" },
    server_name: "host",
  });
  assert.deepEqual(event, { user: { id: "u1" } });
});

test("page addresses lose their search text and emailed-link tokens", () => {
  const event = cleanErrorReport({ request: { url: "https://mogoj.app/search?q=ring#token=abc", headers: { Cookie: "x" }, data: "body" } });
  assert.deepEqual(event.request, { url: "https://mogoj.app/search" });
});

test("text quoted in an error message is removed, property names stay", () => {
  assert.equal(report("SyntaxError", `Unexpected token 'B', "Buy a "big" ring" is not valid JSON`), `Unexpected token 'B', "…" is not valid JSON`);
  assert.equal(report("TypeError", "Cannot read properties of undefined (reading 'title')"), "Cannot read properties of undefined (reading 'title')");
  assert.equal(report("Error", "No account for sam.lee+x@example.test"), "No account for <email>");
});

test("database errors keep the operation, not the values that were being saved", () => {
  const message = "\nInvalid `prisma.task.create()` invocation:\n\n{ data: { title: 'Buy ring' } }\n\nArgument `x` is missing.";
  assert.equal(report("PrismaClientValidationError", message), "Invalid `prisma.task.create()` invocation");
  assert.equal(report("PrismaClientInitializationError", "Can't reach db.internal:5432"), "PrismaClientInitializationError");
});

test("an event with no error or user passes through", () => {
  assert.deepEqual(cleanErrorReport({ message: "hi" }), { message: "hi" });
});

test("the report link opens an email with the details support needs", () => {
  const url = new URL(reportProblemUrl({ app: "web", version: "abc1234", userId: "u1" }));
  assert.equal(url.protocol + url.pathname, `mailto:${CONTACT_EMAIL}`);
  assert.ok(!url.search.includes("+"), "mail apps show + literally");
  assert.match(url.searchParams.get("body")!, /web abc1234/);
  assert.match(url.searchParams.get("body")!, /u1/);
});
