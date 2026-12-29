"use client";

import { useState } from "react";
import Link from "next/link";
import { useForgotPassword } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";
import { MagneticButton } from "@/components/auth/Magnetic";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";

export default function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [email, setEmail] = useState("");

  return (
    <div className="glass spotlight rounded-2xl p-5 shadow-sm">
      <h1 className="text-lg font-semibold">Reset your password</h1>
      {forgot.isSuccess ? (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          If <span className="text-foreground">{email}</span> has a Mogoj account, a reset link is on its way. It works for 30
          minutes. Check your spam folder if you don&apos;t see it.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">We&apos;ll email you a link to choose a new one.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              forgot.mutate({ email: email.trim() });
            }}
            className="mt-4 space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {forgot.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(forgot.error)}</p>}
            <MagneticButton type="submit" disabled={forgot.isPending}>
              {forgot.isPending ? "Sending…" : "Send reset link"}
            </MagneticButton>
          </form>
        </>
      )}
      <p className="mt-4 text-center text-xs text-muted-foreground">
        <Link href="/login" className="font-medium text-primary hover:underline">Back to log in</Link>
      </p>
    </div>
  );
}
