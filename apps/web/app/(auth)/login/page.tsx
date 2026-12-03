"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { loginSchema } from "@mogoj/shared";
import { useLogin } from "@/hooks/useAuth";
import { getApiErrorMessage, refreshSession } from "@/lib/api";
import { safeRedirectPath } from "@/lib/safeRedirect";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { GoogleSignIn } from "@/components/auth/GoogleSignIn";
import { Loader } from "@/components/shared/Loader";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const login = useLogin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resuming, setResuming] = useState(true);

  // Middleware sends people here when it sees no session hint, but the refresh cookie (invisible to
  // page requests) may still be valid: try one silent refresh before asking for a password.
  useEffect(() => {
    let cancelled = false;
    refreshSession().then(
      () => !cancelled && window.location.assign(safeRedirectPath(searchParams.get("from"))),
      () => !cancelled && setResuming(false),
    );
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    try {
      await login.mutateAsync(parsed.data);
      // Full load: the router may hold a signed-out prefetch of "/" (the landing page).
      window.location.assign(safeRedirectPath(searchParams.get("from")));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  if (resuming) return <Loader label="Checking your session…" />;

  return (
    <div className="glass rounded-2xl p-5 shadow-sm">
      <h1 className="text-lg font-semibold">Log in</h1>
      <p className="mt-1 text-xs text-muted-foreground">Welcome back to your PARA workspace</p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <GoogleSignIn redirectTo={searchParams.get("from") ?? "/"} />

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
