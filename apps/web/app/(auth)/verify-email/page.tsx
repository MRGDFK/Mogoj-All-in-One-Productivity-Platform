"use client";

import { useEffect } from "react";
import { useVerifyEmail } from "@/hooks/useAuth";
import { useLinkToken } from "@/hooks/useLinkToken";
import { getApiErrorMessage } from "@/lib/api";
import { MagneticButton } from "@/components/auth/Magnetic";

export default function VerifyEmailPage() {
  const token = useLinkToken();
  const { mutate, isSuccess, isError, error } = useVerifyEmail();

  useEffect(() => {
    if (token) mutate({ token });
  }, [token, mutate]);

  const failed = token === null ? "This link is incomplete. Open it again from the email." : isError ? getApiErrorMessage(error) : null;

  return (
    <div className="glass spotlight rounded-2xl p-5 shadow-sm">
      <h1 className="text-lg font-semibold">
        {isSuccess ? "Email confirmed" : failed ? "We couldn't confirm your email" : "Confirming your email…"}
      </h1>
      <p role={failed ? "alert" : "status"} className="mt-1 text-sm text-muted-foreground">
        {isSuccess ? "Thanks. You can reset your password by email if you ever need to." : failed}
      </p>
      {(isSuccess || failed) && (
        // A full load, so the app reads the new state
        <div className="mt-4">
          <MagneticButton onClick={() => window.location.assign("/")}>Open Mogoj</MagneticButton>
        </div>
      )}
    </div>
  );
}
