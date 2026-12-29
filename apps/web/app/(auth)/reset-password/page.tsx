"use client";

import { useState } from "react";
import Link from "next/link";
import { resetPasswordSchema } from "@mogoj/shared";
import { useResetPassword } from "@/hooks/useAuth";
import { useLinkToken } from "@/hooks/useLinkToken";
import { getApiErrorMessage } from "@/lib/api";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";

export default function ResetPasswordPage() {
  const token = useLinkToken();
  const reset = useResetPassword();
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);
  const error = invalid ?? (reset.isError ? getApiErrorMessage(reset.error) : null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ token, password });
    setInvalid(parsed.success ? null : (parsed.error.issues[0]?.message ?? "Invalid input"));
    if (parsed.success) reset.mutate(parsed.data);
  }

  return (
    <div className="glass rounded-2xl p-5 shadow-sm">
      <h1 className="text-lg font-semibold">{reset.isSuccess ? "Password changed" : "Choose a new password"}</h1>
      {reset.isSuccess ? (
        <>
          <p role="status" className="mt-1 text-sm text-muted-foreground">
            You&apos;ve been signed out everywhere. Log in with your new password.
          </p>
          <Button asChild className="mt-4 w-full">
            <Link href="/login">Log in</Link>
          </Button>
        </>
      ) : token === null ? (
        <p role="alert" className="mt-2 text-sm text-muted-foreground">
          This link is incomplete. Open it again from the email, or{" "}
          <Link href="/forgot-password" className="font-medium text-primary hover:underline">ask for a new one</Link>.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">At least 8 characters. This signs you out on every device.</p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}{" "}
              {reset.isError && <Link href="/forgot-password" className="underline">Get a new link</Link>}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={reset.isPending || !token}>
            {reset.isPending ? "Saving…" : "Change password"}
          </Button>
        </form>
      )}
    </div>
  );
}
