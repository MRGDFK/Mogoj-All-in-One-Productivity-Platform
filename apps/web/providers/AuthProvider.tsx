"use client";

import { createContext, useContext, useEffect } from "react";
import { setUser } from "@sentry/browser";
import { usePathname } from "next/navigation";
import type { AuthUser } from "@mogoj/shared";
import { useMe } from "@/hooks/useAuth";
import { checksSession } from "@/lib/routeAccess";

interface AuthContextValue {
  user: AuthUser | null | undefined;
  isLoading: boolean;
  /** The session check got no answer (offline, server error): not the same as signed out. */
  isError: boolean;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue>({ user: undefined, isLoading: true, isError: false, retry: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Not on the sign-in and emailed-link pages: there is no session to check, and a slow failed refresh would clear
  // the cookies of a sign-in that finished before it.
  const enabled = checksSession(usePathname());
  const { data: user, isLoading, isError, refetch } = useMe({ enabled });
  const userId = user?.id;
  // Only the ID goes into crash reports.
  useEffect(() => setUser(userId ? { id: userId } : null), [userId]);

  return (
    <AuthContext.Provider value={{ user: user ?? null, isLoading, isError, retry: () => void refetch() }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  return useContext(AuthContext);
}
