import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRefresher } from "./refreshSession";

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

describe("createRefresher", () => {
  it("shares one refresh between concurrent callers", async () => {
    let calls = 0;
    const refresh = createRefresher({ post: async () => void calls++ });
    await Promise.all([refresh(), refresh(), refresh()]);
    assert.equal(calls, 1);
  });

  it("retries once when another tab won the race (409): the shared cookie is fresh by then", async () => {
    const statuses = [409, 200];
    const refresh = createRefresher({
      post: async () => {
        const s = statuses.shift();
        if (s !== 200) throw httpError(s!);
      },
    });
    await refresh();
    assert.equal(statuses.length, 0);
  });

  it("does not retry a definitive failure (401)", async () => {
    let calls = 0;
    const refresh = createRefresher({
      post: async () => {
        calls++;
        throw httpError(401);
      },
    });
    await assert.rejects(refresh());
    assert.equal(calls, 1);
  });

  it("runs the refresh inside the cross-tab lock when one is available", async () => {
    const order: string[] = [];
    const refresh = createRefresher({
      post: async () => void order.push("post"),
      withLock: async (fn) => {
        order.push("lock");
        await fn();
        order.push("unlock");
      },
    });
    await refresh();
    assert.deepEqual(order, ["lock", "post", "unlock"]);
  });

  it("starts a new refresh after the previous one settles", async () => {
    let calls = 0;
    const refresh = createRefresher({ post: async () => void calls++ });
    await refresh();
    await refresh();
    assert.equal(calls, 2);
  });
});
