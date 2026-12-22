import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiRequestError, createApiClient, type TokenPair, type TokenStore } from "./apiClient";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };
type Reply = { status: number; body: unknown } | "network-error" | (() => Reply);

// Fake fetch: records calls, answers from a per-path queue of replies.
function fakeFetch(routes: Record<string, Reply[]>) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init: RequestInit = {}) => {
    const path = url.replace("http://api.test/api/v1", "");
    calls.push({
      url,
      method: init.method ?? "GET",
      headers: init.headers as Record<string, string>,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    });
    let reply = routes[path]?.shift();
    while (typeof reply === "function") reply = reply();
    if (!reply) throw new Error(`unexpected request ${path}`);
    if (reply === "network-error") throw new TypeError("Network request failed");
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  };
  return { calls, fetchFn: fetchFn as typeof fetch };
}

function memoryStore(initial: TokenPair | null = null) {
  let pair = initial;
  const store: TokenStore = {
    get: async () => pair,
    set: async (p) => {
      pair = p;
    },
    clear: async () => {
      pair = null;
    },
  };
  return { store, current: () => pair };
}

const ok = (data: unknown, status = 200) => ({ status, body: { success: true, message: "ok", data } });
const fail = (status: number, message: string) => ({ status, body: { success: false, message } });
const pair = (n: number): TokenPair => ({ accessToken: `at${n}`, refreshToken: `rt${n}` });

function client(routes: Record<string, Reply[]>, tokens: TokenPair | null = pair(1)) {
  const f = fakeFetch(routes);
  const m = memoryStore(tokens);
  let loggedOut = 0;
  const api = createApiClient({
    baseUrl: "http://api.test/api/v1",
    fetch: f.fetchFn,
    tokens: m.store,
    onSessionExpired: () => {
      loggedOut++;
    },
  });
  return { api, calls: f.calls, tokens: m.current, store: m.store, loggedOut: () => loggedOut };
}

test("every request sends X-Client-Type: mobile and the Bearer token, and unwraps data", async () => {
  const c = client({ "/inbox": [ok([{ id: "i1" }])] });
  assert.deepEqual(await c.api.request("GET", "/inbox"), [{ id: "i1" }]);
  assert.equal(c.calls[0]!.headers["X-Client-Type"], "mobile");
  assert.equal(c.calls[0]!.headers.Authorization, "Bearer at1");
});

test("JSON bodies are sent with a content type", async () => {
  const c = client({ "/inbox": [ok({ id: "i1" }, 201)] });
  await c.api.request("POST", "/inbox", { title: "x" });
  assert.equal(c.calls[0]!.method, "POST");
  assert.equal(c.calls[0]!.headers["Content-Type"], "application/json");
  assert.deepEqual(c.calls[0]!.body, { title: "x" });
});

test("an error envelope throws ApiRequestError with status and server message", async () => {
  const c = client({ "/inbox/x/process": [fail(409, "already processed into a task")] });
  await assert.rejects(c.api.request("POST", "/inbox/x/process", { target: "project" }), (e) => {
    assert.ok(e instanceof ApiRequestError);
    assert.equal(e.status, 409);
    assert.equal(e.message, "already processed into a task");
    return true;
  });
});

test("a network failure throws ApiRequestError with status 0 (offline)", async () => {
  const c = client({ "/inbox": ["network-error"] });
  await assert.rejects(c.api.request("GET", "/inbox"), (e) => e instanceof ApiRequestError && e.status === 0);
});

test("a 401 refreshes once with the body refresh token, stores the new pair and retries", async () => {
  const c = client({
    "/tasks": [fail(401, "Session expired"), ok([])],
    "/auth/refresh": [ok(pair(2))],
  });
  assert.deepEqual(await c.api.request("GET", "/tasks"), []);
  const refresh = c.calls.find((x) => x.url.endsWith("/auth/refresh"))!;
  assert.deepEqual(refresh.body, { refreshToken: "rt1" });
  assert.equal(refresh.headers["X-Client-Type"], "mobile");
  assert.equal(refresh.headers.Authorization, undefined);
  assert.deepEqual(c.tokens(), pair(2));
  assert.equal(c.calls.at(-1)!.headers.Authorization, "Bearer at2");
});

test("concurrent 401s share a single refresh call", async () => {
  const c = client({
    "/tasks": [fail(401, "x"), ok([])],
    "/inbox": [fail(401, "x"), ok([])],
    "/auth/refresh": [ok(pair(2))],
  });
  await Promise.all([c.api.request("GET", "/tasks"), c.api.request("GET", "/inbox")]);
  assert.equal(c.calls.filter((x) => x.url.endsWith("/auth/refresh")).length, 1);
});

test("a rejected refresh token (401) clears tokens and reports the expired session", async () => {
  const c = client({ "/tasks": [fail(401, "Session expired")], "/auth/refresh": [fail(401, "Invalid refresh token")] });
  await assert.rejects(c.api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 401);
  assert.equal(c.tokens(), null);
  assert.equal(c.loggedOut(), 1);
});

test("a 401 refresh after another client (the widget) already rotated retries with the stored pair, not logout", async () => {
  const routes: Record<string, Reply[]> = { "/tasks": [fail(401, "x"), ok([])] };
  const c = client(routes);
  // The widget rotates rt1 -> pair(2) while our refresh is in flight, so ours is rejected.
  routes["/auth/refresh"] = [
    () => {
      void c.store.set(pair(2));
      return fail(401, "Invalid refresh token");
    },
  ];
  assert.deepEqual(await c.api.request("GET", "/tasks"), []);
  assert.equal(c.calls.at(-1)!.headers.Authorization, "Bearer at2");
  assert.deepEqual(c.tokens(), pair(2));
  assert.equal(c.loggedOut(), 0);
});

test("a refresh that fails for other reasons (429, offline) keeps the tokens", async () => {
  const c = client({ "/tasks": [fail(401, "x"), fail(401, "x")], "/auth/refresh": [fail(429, "Too many"), "network-error"] });
  await assert.rejects(c.api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 429);
  await assert.rejects(c.api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 0);
  assert.deepEqual(c.tokens(), pair(1));
  assert.equal(c.loggedOut(), 0);
});

test("a request still 401 after a successful refresh is not retried again", async () => {
  const c = client({ "/tasks": [fail(401, "x"), fail(401, "x")], "/auth/refresh": [ok(pair(2))] });
  await assert.rejects(c.api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 401);
  assert.equal(c.calls.filter((x) => x.url.endsWith("/auth/refresh")).length, 1);
});

test("without tokens a 401 does not try to refresh", async () => {
  const c = client({ "/auth/me": [fail(401, "Not authenticated")] }, null);
  await assert.rejects(c.api.request("GET", "/auth/me"), (e) => e instanceof ApiRequestError && e.status === 401);
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0]!.headers.Authorization, undefined);
});

test("login stores the token pair and returns the user; a wrong password does not refresh", async () => {
  const c = client(
    {
      "/auth/login": [
        ok({ ...pair(5), user: { id: "u1", email: "a@b.c" } }),
        fail(401, "Invalid email or password"),
      ],
    },
    null,
  );
  assert.deepEqual(await c.api.login("a@b.c", "pw"), { id: "u1", email: "a@b.c" });
  assert.deepEqual(c.tokens(), pair(5));
  assert.deepEqual(c.calls[0]!.body, { email: "a@b.c", password: "pw" });
  await assert.rejects(c.api.login("a@b.c", "bad"), (e) => e instanceof ApiRequestError && e.status === 401);
  assert.equal(c.calls.filter((x) => x.url.endsWith("/auth/refresh")).length, 0);
});

test("logout revokes the refresh token with Bearer auth, then clears tokens even if offline", async () => {
  const c = client({ "/auth/logout": [ok(null)] });
  await c.api.logout();
  assert.deepEqual(c.calls[0]!.body, { refreshToken: "rt1" });
  assert.equal(c.calls[0]!.headers.Authorization, "Bearer at1");
  assert.equal(c.tokens(), null);

  const offline = client({ "/auth/logout": ["network-error"] });
  await offline.api.logout();
  assert.equal(offline.tokens(), null);
});

test("loginWithGoogle posts the ID token, stores the token pair and returns the user", async () => {
  const c = client({ "/auth/google": [ok({ ...pair(7), user: { id: "u1" } })] }, null);
  assert.deepEqual(await c.api.loginWithGoogle("google-id-token"), { id: "u1" });
  assert.deepEqual(c.calls[0]!.body, { idToken: "google-id-token" });
  assert.equal(c.calls[0]!.headers["X-Client-Type"], "mobile");
  assert.deepEqual(c.tokens(), pair(7));
});

test("a refresh is skipped when the widget already stored a newer pair", async () => {
  const routes: Record<string, Reply[]> = { "/auth/refresh": [] };
  const c = client(routes);
  routes["/tasks"] = [
    () => {
      void c.store.set(pair(2)); // rotated while this request was in flight
      return fail(401, "Session expired");
    },
    ok([]),
  ];
  assert.deepEqual(await c.api.request("GET", "/tasks"), []);
  assert.deepEqual(c.calls.map((x) => x.headers.Authorization), ["Bearer at1", "Bearer at2"]);
});

test("a server that never answers times out as unreachable (status 0) and keeps the session", async () => {
  const m = memoryStore(pair(1));
  const hang = ((_url: string, init: RequestInit) =>
    new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted"))))) as unknown as typeof fetch;
  const api = createApiClient({ baseUrl: "http://api.test", fetch: hang, tokens: m.store, onSessionExpired: () => {}, timeoutMs: 10 });
  await assert.rejects(api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 0);
  assert.deepEqual(m.current(), pair(1));
});

test("a body that stalls after the headers also times out as status 0", async () => {
  const stall = (async (_url: string, init: RequestInit) => ({
    ok: true,
    status: 200,
    json: () => new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted")))),
  })) as unknown as typeof fetch;
  const api = createApiClient({ baseUrl: "http://api.test", fetch: stall, tokens: memoryStore(pair(1)).store, onSessionExpired: () => {}, timeoutMs: 10 });
  await assert.rejects(api.request("GET", "/tasks"), (e) => e instanceof ApiRequestError && e.status === 0);
});

test("signing out while a refresh is in flight does not bring the tokens back", async () => {
  const routes: Record<string, Reply[]> = { "/tasks": [fail(401, "x"), fail(401, "x")] };
  const c = client(routes);
  routes["/auth/refresh"] = [
    () => {
      void c.store.clear();
      return ok(pair(2));
    },
  ];
  await assert.rejects(c.api.request("GET", "/tasks"));
  assert.equal(c.tokens(), null);
});
