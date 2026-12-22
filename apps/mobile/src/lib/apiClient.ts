// Mogoj API client for the mobile app. Pure TS (fetch + token store are
// injected) so it runs under node:test. Mirrors apps/web/lib/api.ts, but with
// Bearer tokens instead of cookies (Phase 1 mobile auth, X-Client-Type: mobile).

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface TokenStore {
  get(): Promise<TokenPair | null>;
  set(pair: TokenPair): Promise<void>;
  clear(): Promise<void>;
}

/** status 0 = the request never reached the server (offline, DNS, timeout). */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

interface Options {
  baseUrl: string;
  fetch: typeof fetch;
  tokens: TokenStore;
  /** Called after the refresh token was rejected and tokens were cleared. */
  onSessionExpired: () => void;
  /** Give up on a silent server; covers a cold API + database start. */
  timeoutMs?: number;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function createApiClient({ baseUrl, fetch: fetchFn, tokens, onSessionExpired, timeoutMs = 20_000 }: Options) {
  let refreshing: Promise<void> | null = null;

  async function send<T>(method: Method, path: string, body: unknown, accessToken?: string): Promise<T> {
    const headers: Record<string, string> = { "X-Client-Type": "mobile", Accept: "application/json" };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    let res: Response;
    let json: { success: boolean; message?: string; data?: T } | null;
    try {
      res = await fetchFn(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      json = await res.json().catch((err: unknown) => {
        if (abort.signal.aborted) throw err;
        return null; // not JSON, e.g. a proxy's error page
      });
    } catch {
      throw new ApiRequestError(0, abort.signal.aborted ? "Mogoj took too long to answer" : "You're offline");
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok || !json?.success) {
      throw new ApiRequestError(res.status, json?.message ?? `Request failed (${res.status})`);
    }
    return json.data as T;
  }

  // One refresh at a time; concurrent 401s wait on the same promise.
  function refresh(refreshToken: string): Promise<void> {
    refreshing ??= (async () => {
      // The widget (or an earlier request) may have rotated while this one was in flight: use that pair.
      const current = await tokens.get();
      if (current && current.refreshToken !== refreshToken) return;
      try {
        const next = await send<TokenPair>("POST", "/auth/refresh", { refreshToken });
        // Signed out (or replaced) while waiting: don't bring the session back.
        if ((await tokens.get())?.refreshToken === refreshToken) await tokens.set(next);
      } catch (err) {
        // Only a rejected token ends the session; offline/429/5xx keep it.
        if (err instanceof ApiRequestError && err.status === 401) {
          // The widget runs its own client on the same store: if it rotated first, use its pair.
          const stored = await tokens.get();
          if (stored && stored.refreshToken !== refreshToken) return;
          await tokens.clear();
          onSessionExpired();
        }
        throw err;
      }
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const pair = await tokens.get();
    try {
      return await send<T>(method, path, body, pair?.accessToken);
    } catch (err) {
      if (!(err instanceof ApiRequestError) || err.status !== 401 || !pair) throw err;
      await refresh(pair.refreshToken);
      const next = await tokens.get();
      return send<T>(method, path, body, next?.accessToken);
    }
  }

  async function signInWith<U>(path: string, body: unknown): Promise<U> {
    const { user, ...pair } = await send<TokenPair & { user: U }>("POST", path, body);
    await tokens.set(pair);
    return user;
  }
  const login = <U>(email: string, password: string) => signInWith<U>("/auth/login", { email, password });
  const loginWithGoogle = <U>(idToken: string) => signInWith<U>("/auth/google", { idToken });

  // Best effort: revoke server-side, but always forget the tokens locally.
  async function logout(): Promise<void> {
    const pair = await tokens.get();
    if (pair) {
      await send("POST", "/auth/logout", { refreshToken: pair.refreshToken }, pair.accessToken).catch(() => {});
    }
    await tokens.clear();
  }

  return { request, login, loginWithGoogle, logout };
}

export type ApiClient = ReturnType<typeof createApiClient>;
