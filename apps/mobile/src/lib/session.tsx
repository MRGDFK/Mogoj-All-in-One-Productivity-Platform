import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import type { AuthUser } from "@mogoj/shared";
import { ApiRequestError, createApiClient, type ApiClient, type TokenPair, type TokenStore } from "./apiClient";
import { API_URL } from "./config";

const TOKENS_KEY = "mogoj.tokens";

// Tokens live in the Android Keystore / iOS Keychain, never in plain storage.
// Exported for the widget task handler, which runs headless outside the React tree.
export const secureTokens: TokenStore = {
  async get() {
    const raw = await SecureStore.getItemAsync(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as TokenPair) : null;
  },
  set: (pair) => SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify(pair)),
  clear: () => SecureStore.deleteItemAsync(TOKENS_KEY),
};

type Status = "loading" | "signedOut" | "signedIn";

interface Session {
  status: Status;
  user: AuthUser | null;
  api: ApiClient;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** PATCH /auth/profile replaces preferences wholesale: pass the merged object. */
  savePreferences(preferences: Record<string, unknown>): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: API_URL,
        fetch: (...args) => fetch(...args),
        tokens: secureTokens,
        onSessionExpired: () => {
          setUser(null);
          setStatus("signedOut");
        },
      }),
    [],
  );

  useEffect(() => {
    (async () => {
      if (!(await secureTokens.get())) return setStatus("signedOut");
      try {
        setUser(await api.request<AuthUser>("GET", "/auth/me"));
        setStatus("signedIn");
      } catch (err) {
        // Offline at launch: stay signed in on the stored tokens.
        if (err instanceof ApiRequestError && err.status === 0) setStatus("signedIn");
        else setStatus("signedOut");
      }
    })();
  }, [api]);

  const value: Session = {
    status,
    user,
    api,
    async signIn(email, password) {
      setUser(await api.login<AuthUser>(email, password));
      setStatus("signedIn");
    },
    async signOut() {
      await api.logout();
      setUser(null);
      setStatus("signedOut");
    },
    async savePreferences(preferences) {
      const before = user;
      if (before) setUser({ ...before, preferences });
      try {
        setUser(await api.request<AuthUser>("PATCH", "/auth/profile", { preferences }));
      } catch (err) {
        setUser(before);
        throw err;
      }
    },
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession must be used inside SessionProvider");
  return s;
}
