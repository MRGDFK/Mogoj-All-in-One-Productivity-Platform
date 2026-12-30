"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useUIStore } from "@/store/useUIStore";
import { useAuthContext } from "@/providers/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/shared/Button";
import { Loader } from "@/components/shared/Loader";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isError, retry } = useAuthContext();
  const router = useRouter();

  // Before the shell mounts, so a collapsed sidebar doesn't open and then slide shut on every load
  useEffect(() => {
    void useUIStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!isLoading && !isError && !user) {
      router.replace("/login");
    }
  }, [isLoading, isError, user, router]);

  if (isError && !user) {
    return (
      <div role="alert" className="flex h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm font-medium">Can&apos;t reach Mogoj</p>
        <p className="text-sm text-muted-foreground">You&apos;re still signed in. Check your connection and try again.</p>
        <Button variant="outline" onClick={retry}>Retry</Button>
      </div>
    );
  }

  if (isLoading || !user) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader label="Loading Mogoj…" />
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
