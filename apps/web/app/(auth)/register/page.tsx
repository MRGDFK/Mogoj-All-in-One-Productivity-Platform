"use client";

import { useState } from "react";
import Link from "next/link";
import { formCompleteness, passwordsMatch, registerSchema } from "@mogoj/shared";
import { useRegister, useSignupStatus } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { useStageProgress } from "@/components/auth/AuthStage";
import { GoogleSignIn } from "@/components/auth/GoogleSignIn";
import { MagneticButton } from "@/components/auth/Magnetic";
import { NewPasswordFields } from "@/components/auth/NewPasswordFields";
import { SignupClosed } from "@/components/auth/SignupClosed";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const { data: signup, isPending } = useSignupStatus();

  return (
    // Hidden until we know, so nobody starts typing into a form that is about to go away.
    <div className="glass spotlight rounded-2xl p-5 shadow-sm" aria-busy={isPending}>
      <div className={cn(isPending && "invisible")}>
        {signup && !signup.open ? <SignupClosed opensAt={signup.opensAt} /> : <RegisterForm />}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

function RegisterForm() {
  const register = useRegister();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const matches = passwordsMatch(password, again);
  // Three fields in the schema, plus the second password
  useStageProgress((formCompleteness(registerSchema, { name, email, password }) * 3 + (matches ? 1 : 0)) / 4);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    if (!matches) {
      setError("The two passwords don't match");
      return;
    }

    try {
      await register.mutateAsync(parsed.data);
      // Full load: the router may hold a signed-out prefetch of "/" (the landing page).
      window.location.assign("/");
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <>
      <h1 className="text-lg font-semibold">Create your account</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Set up your PARA workspace in a few seconds.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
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
        <NewPasswordFields
          label="Password"
          password={password}
          onPassword={(v) => { setPassword(v); setError(null); }}
          again={again}
          onAgain={(v) => { setAgain(v); setError(null); }}
          known={[name, email]}
        />

        {error && <p className="text-sm text-destructive">{error}</p>}

        <MagneticButton type="submit" disabled={register.isPending}>
          {register.isPending ? "Creating account…" : "Create account"}
        </MagneticButton>
      </form>

      <GoogleSignIn />
    </>
  );
}
