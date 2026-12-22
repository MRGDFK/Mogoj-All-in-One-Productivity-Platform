import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { api, fetchMe } from "./api";

// Replies per path, consumed in order; "down" = the request never got an answer.
let replies: Record<string, (number | "down")[]> = {};
let calls: string[] = [];
api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  calls.push(config.url!);
  const status = replies[config.url!]?.shift() ?? "down";
  if (status === "down") throw new AxiosError("Network Error", "ERR_NETWORK", config);
  const response = { status, data: { success: status === 200, data: { id: "u1" }, message: `HTTP ${status}` }, config, headers: {}, statusText: "" } as AxiosResponse;
  if (status !== 200) throw new AxiosError(`HTTP ${status}`, "ERR", config, null, response);
  return response;
};

describe("fetchMe", () => {
  beforeEach(() => {
    replies = {};
    calls = [];
  });

  it("returns the user after a silent refresh", async () => {
    replies = { "/auth/me": [401, 200], "/auth/refresh": [200] };
    assert.deepEqual(await fetchMe(), { id: "u1" });
    assert.deepEqual(calls, ["/auth/me", "/auth/refresh", "/auth/me"]);
  });

  it("is signed out only when the server rejects the session", async () => {
    replies = { "/auth/me": [401], "/auth/refresh": [401] };
    assert.equal(await fetchMe(), null);
  });

  it("throws when the server is down or failing: that is not a sign-out", async () => {
    replies = { "/auth/me": ["down"] };
    await assert.rejects(fetchMe());
    replies = { "/auth/me": [500] };
    await assert.rejects(fetchMe());
  });

  it("throws when the refresh itself could not be answered", async () => {
    replies = { "/auth/me": [401], "/auth/refresh": [503] };
    await assert.rejects(fetchMe(), (e) => e instanceof AxiosError && e.response?.status === 503);
    replies = { "/auth/me": [401], "/auth/refresh": ["down"] };
    await assert.rejects(fetchMe(), (e) => e instanceof AxiosError && !e.response);
  });

  it("requests have a timeout, so a hung server cannot spin forever", () => {
    assert.ok(api.defaults.timeout! > 0);
  });
});
