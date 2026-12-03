import { test } from "node:test";
import assert from "node:assert/strict";
import { localDataAction } from "./localOwner";

test("the same account signing back in keeps its unsynced work", () => {
  assert.equal(localDataAction("userA", "userA"), "keep");
});

test("a different account signing in wipes the previous account's queue and caches", () => {
  assert.equal(localDataAction("userA", "userB"), "reset");
});

test("data saved before owners were recorded is adopted by the signed-in account", () => {
  assert.equal(localDataAction(null, "userA"), "adopt");
});
