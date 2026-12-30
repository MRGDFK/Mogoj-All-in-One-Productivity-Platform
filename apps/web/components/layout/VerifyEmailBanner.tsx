"use client";

import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { useMe, useResendVerification } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";
import { Button } from "@/components/shared/Button";

export function VerifyEmailBanner() {
  const { data: me } = useMe();
  const resend = useResendVerification();
  if (!me || me.emailVerifiedAt !== null) return null;

  return (
    <div className="spotlight relative mb-4 max-lg:mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-white/10 bg-white/[0.035] px-3.5 py-1.5 max-lg:py-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]">
      <MailCheck className="h-4.5 w-4.5 shrink-0 text-brand" />
      <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
        Confirm your email so you can reset your password if you forget it. We sent a link to{" "}
        <span className="break-words text-foreground">{me.email}</span>.
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={resend.isPending || resend.isSuccess}
        onClick={() =>
          resend.mutate(undefined, {
            onSuccess: () => toast.success("Confirmation email sent"),
            onError: (err) => toast.error(getApiErrorMessage(err)),
          })
        }
      >
        {resend.isSuccess ? "Sent" : "Send again"}
      </Button>
    </div>
  );
}
