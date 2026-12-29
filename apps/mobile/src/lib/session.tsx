import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import Storage from "expo-sqlite/kv-store";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "@mogoj/shared";
import { createApiClient, type ApiClient, type TokenPair, type TokenStore } from "./apiClient";
import { API_URL, GOOGLE_WEB_CLIENT_ID } from "./config";
import { setReportUser } from "./errorReporting";
import { hydrateQueries, restoreSession } from "./restoreSession";
import { clearUnsentCapture } from "./unsentCapture";

const TOKENS_KEY = "mogoj.tokens";
/** Last known profile, so the app opens without waiting for the server. */
const USER_KEY = "mogoj.user";

function readSavedUser(): AuthUser | null {
  try {
    return JSON.parse(Storage.getItemSync(USER_KEY) ?? "null") as AuthUser | null;
  } catch {
    return null;
  }
}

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
  /** Resolves without signing in if the user closes Google's account picker. */
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  /** PATCH /auth/profile replaces preferences wholesale: return `current` with your change merged in. */
  savePreferences(update: (current: AuthUser["preferences"] | undefined) => Record<string, unknown>): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const queryClient = useQueryClient();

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
    void restoreSession<AuthUser>({
      hasTokens: async () => (await secureTokens.get()) !== null,
      loadCached: () => {
        hydrateQueries(queryClient, (key) => Storage.getItemSync(key));
        return readSavedUser();
      },
      fetchUser: () => api.request<AuthUser>("GET", "/auth/me"),
      apply: (nextStatus, nextUser) => {
        setUser(nextUser);
        setStatus(nextStatus);
      },
    });
  }, [api, queryClient]);

  const userId = user?.id;
  useEffect(() => setReportUser(userId), [userId]);

  // Keep the saved profile in step with the session, and drop it when the session ends.
  useEffect(() => {
    if (user) void Storage.setItem(USER_KEY, JSON.stringify(user));
    else if (status === "signedOut") {
      clearUnsentCapture();
      void Storage.removeItem(USER_KEY);
    }
  }, [user, status]);

  const value: Session = {
    status,
    user,
    api,
    async signIn(email, password) {
      setUser(await api.login<AuthUser>(email, password));
      setStatus("signedIn");
    },
    async signInWithGoogle() {
      // Loaded lazily: the native module is missing in Expo Go, and this keeps the login screen alive there.
      const { GoogleSignin, isSuccessResponse } = await import("@react-native-google-signin/google-signin");
      GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
      await GoogleSignin.hasPlayServices();
      // Drop any remembered account so Google always shows the account picker.
      await GoogleSignin.signOut().catch(() => {});
      const res = await GoogleSignin.signIn();
      if (!isSuccessResponse(res)) return;
      if (!res.data.idToken) throw new Error("Google didn't return an ID token");
      setUser(await api.loginWithGoogle<AuthUser>(res.data.idToken));
      setStatus("signedIn");
    },
    async signOut() {
      await api.logout();
      // Forget the Google account too, so the next Google sign-in shows the account picker.
      await import("@react-native-google-signin/google-signin")
        .then(({ GoogleSignin }) => GoogleSignin.signOut())
        .catch(() => {});
      setUser(null);
      setStatus("signedOut");
    },
    async savePreferences(update) {
      const before = user;
      if (before) setUser({ ...before, preferences: update(before.preferences) });
      try {
        // Merge into the server's copy: ours can be days old, and saving it would undo changes made on the web.
        const preferences = update((await api.request<AuthUser>("GET", "/auth/me")).preferences);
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
