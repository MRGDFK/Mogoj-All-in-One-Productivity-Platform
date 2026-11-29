import { test } from "node:test";
import assert from "node:assert/strict";
import { createProjectSchema, createResourceSchema, createTaskSchema } from "@mogoj/shared";
import { createOnce } from "./createOnce.js";

const CID = "3f2b8c1e-9a4d-4c6b-8e2f-1a2b3c4d5e6f";
const AREA = "cmarea00000000000000000001";

function fake(found: unknown = null, createResult: unknown = { id: "new" }) {
  const calls = { find: 0, create: 0 };
  return {
    calls,
    find: async () => {
      calls.find++;
      return found as { id: string } | null;
    },
    create: async () => {
      calls.create++;
      if (createResult instanceof Error || (createResult as { code?: string })?.code) throw createResult;
      return createResult as { id: string };
    },
  };
}

test("without a clientId it just creates (no lookup)", async () => {
  const f = fake();
  assert.deepEqual(await createOnce(undefined, f.find, f.create), { record: { id: "new" }, created: true });
  assert.deepEqual(f.calls, { find: 0, create: 1 });
});

test("a clientId seen before returns the existing record and creates nothing", async () => {
  const f = fake({ id: "old" });
  assert.deepEqual(await createOnce(CID, f.find, f.create), { record: { id: "old" }, created: false });
  assert.deepEqual(f.calls, { find: 1, create: 0 });
});

test("a new clientId creates the record", async () => {
  const f = fake(null);
  assert.deepEqual(await createOnce(CID, f.find, f.create), { record: { id: "new" }, created: true });
});

test("losing a race (unique violation) returns the record the other request created", async () => {
  let n = 0;
  const find = async () => (n++ === 0 ? null : { id: "winner" });
  const create = async () => {
    throw Object.assign(new Error("dup"), { code: "P2002" });
  };
  assert.deepEqual(await createOnce(CID, find, create), { record: { id: "winner" }, created: false });
});

test("other errors, and unique violations without a clientId, are rethrown", async () => {
  await assert.rejects(createOnce(CID, fake(null).find, fake(null, new Error("db down")).create), /db down/);
  const dup = Object.assign(new Error("dup"), { code: "P2002" });
  await assert.rejects(createOnce(undefined, fake().find, fake(null, dup).create), /dup/);
});

test("the create schemas accept an optional UUID clientId and reject anything else", () => {
  const bodies = [
    [createTaskSchema, { title: "t", areaId: AREA }],
    [createProjectSchema, { name: "p", areaId: AREA }],
    [createResourceSchema, { title: "r", type: "note", areaIds: [AREA] }],
  ] as const;
  for (const [schema, body] of bodies) {
    const ok = schema.safeParse({ ...body, clientId: CID });
    assert.equal(ok.success, true, JSON.stringify(ok.error?.flatten()));
    assert.equal(ok.success && (ok.data as { clientId?: string }).clientId, CID);
    assert.equal(schema.safeParse(body).success, true);
    assert.equal(schema.safeParse({ ...body, clientId: "nope" }).success, false);
  }
});
