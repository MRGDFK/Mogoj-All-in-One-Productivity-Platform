import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "./apiClient";
import { hydrateQueries, restoreSession } from "./restoreSession";

type U = { id: string; name: string };
const cached: U = { id: "u1", name: "cached" };
const fresh: U = { id: "u1", name: "fresh" };

function run(o: { tokens?: () => Promise<boolean>; cached?: U | null; fetchUser?: () => Promise<U> }) {
  const seen: [string, U | null][] = [];
  const done = restoreSession<U>({
    hasTokens: o.tokens ?? (async () => true),
    loadCached: () => (o.cached === undefined ? cached : o.cached),
    fetchUser: o.fetchUser ?? (async () => fresh),
    apply: (status, user) => seen.push([status, user]),
  });
  return { seen, done };
}

test("opens with the saved profile before the server answers, then updates it", async () => {
  let answer!: (u: U) => void;
  const r = run({ fetchUser: () => new Promise((res) => (answer = res)) });
  await new Promise((res) => setImmediate(res));
  assert.deepEqual(r.seen, [["signedIn", cached]]);
  answer(fresh);
  await r.done;
  assert.deepEqual(r.seen.at(-1), ["signedIn", fresh]);
});

test("no tokens: signed out, without reading saved data or calling the server", async () => {
  const r = run({ tokens: async () => false, fetchUser: async () => assert.fail("called the server") });
  await r.done;
  assert.deepEqual(r.seen, [["signedOut", null]]);
});

test("offline, 5xx and timeouts keep the session open", async () => {
  for (const status of [0, 500, 503]) {
    const r = run({ fetchUser: async () => { throw new ApiRequestError(status, "x"); } });
    await r.done;
    assert.deepEqual(r.seen, [["signedIn", cached]]);
  }
});

test("a rejected session signs out", async () => {
  const r = run({ fetchUser: async () => { throw new ApiRequestError(401, "x"); } });
  await r.done;
  assert.deepEqual(r.seen.at(-1), ["signedOut", null]);
});

test("an answer that arrives after signing out does not sign back in", async () => {
  let signedIn = true;
  const r = run({ tokens: async () => signedIn, fetchUser: async () => { signedIn = false; return fresh; } });
  await r.done;
  assert.deepEqual(r.seen, [["signedIn", cached]]);
});

test("an unreadable token store goes to sign-in instead of loading forever", async () => {
  const r = run({ tokens: async () => { throw new Error("keystore"); } });
  await r.done;
  assert.deepEqual(r.seen, [["signedOut", null]]);
});

test("saved lists fill the query cache as stale, so screens show them and still refetch", () => {
  const qc = new QueryClient();
  hydrateQueries(qc, (key) => (key === "mogoj.tasks" ? '[{"id":"t1"}]' : key === "mogoj.areas" ? "{broken" : null));
  assert.deepEqual(qc.getQueryData(["tasks"]), [{ id: "t1" }]);
  assert.equal(qc.getQueryState(["tasks"])!.dataUpdatedAt, 0);
  assert.equal(qc.getQueryData(["areas", "active"]), undefined);
  assert.equal(qc.getQueryData(["dashboard"]), undefined);
  qc.clear();
});

test("saved lists never replace data that is already loaded", () => {
  const qc = new QueryClient();
  qc.setQueryData(["tasks"], ["live"]);
  hydrateQueries(qc, () => '["old"]');
  assert.deepEqual(qc.getQueryData(["tasks"]), ["live"]);
  qc.clear();
});
