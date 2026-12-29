"use client";

import { useState } from "react";
import Link from "next/link";
import { passwordsMatch, resetPasswordSchema } from "@mogoj/shared";
import { useResetPassword } from "@/hooks/useAuth";
import { useLinkToken } from "@/hooks/useLinkToken";
import { getApiErrorMessage } from "@/lib/api";
import { Magnetic, MagneticButton } from "@/components/auth/Magnetic";
import { NewPasswordFields } from "@/components/auth/NewPasswordFields";
import { Button } from "@/components/shared/Button";

export default function ResetPasswordPage() {
  const token = useLinkToken();
  const reset = useResetPassword();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);
  const error = invalid ?? (reset.isError ? getApiErrorMessage(reset.error) : null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) return setInvalid(parsed.error.issues[0]?.message ?? "Invalid input");
    if (!passwordsMatch(password, again)) return setInvalid("The two passwords don't match");
    setInvalid(null);
    reset.mutate(parsed.data);
  }

  return (
    <div className="glass spotlight rounded-2xl p-5 shadow-sm">
      <h1 className="text-lg font-semibold">{reset.isSuccess ? "Password changed" : "Choose a new password"}</h1>
      {reset.isSuccess ? (
        <>
          <p role="status" className="mt-1 text-sm text-muted-foreground">
            You&apos;ve been signed out everywhere. Log in with your new password.
          </p>
          <Magnetic className="mt-4">
            <Button asChild size="lg" className="spotlight w-full">
              <Link href="/login">Log in</Link>
            </Button>
          </Magnetic>
        </>
      ) : token === null ? (
        <p role="alert" className="mt-2 text-sm text-muted-foreground">
          This link is incomplete. Open it again from the email, or{" "}
          <Link href="/forgot-password" className="font-medium text-primary hover:underline">ask for a new one</Link>.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <NewPasswordFields
            label="New password"
            password={password}
            onPassword={(v) => { setPassword(v); setInvalid(null); }}
            again={again}
            onAgain={(v) => { setAgain(v); setInvalid(null); }}
          />
          <p className="text-xs text-muted-foreground">This signs you out on every device.</p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}{" "}
              {reset.isError && <Link href="/forgot-password" className="underline">Get a new link</Link>}
            </p>
          )}
          <MagneticButton type="submit" disabled={reset.isPending || !token}>
            {reset.isPending ? "Saving…" : "Change password"}
          </MagneticButton>
        </form>
      )}
    </div>
  );
}
