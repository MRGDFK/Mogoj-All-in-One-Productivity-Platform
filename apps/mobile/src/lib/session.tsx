import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import type { AuthUser } from "@mogoj/shared";
import { ApiRequestError, createApiClient, type ApiClient, type TokenPair, type TokenStore } from "./apiClient";
import { API_URL, GOOGLE_WEB_CLIENT_ID } from "./config";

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
  /** Resolves without signing in if the user closes Google's account picker. */
  signInWithGoogle(): Promise<void>;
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
        // Only a rejected session signs out; offline, 5xx or a cold server keep the stored tokens.
        setStatus(err instanceof ApiRequestError && err.status === 401 ? "signedOut" : "signedIn");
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
