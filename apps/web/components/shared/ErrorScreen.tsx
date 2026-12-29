"use client";

import { useEffect } from "react";
import { captureException } from "@sentry/browser";
import { reportProblemUrl } from "@mogoj/shared";
import { Button } from "@/components/shared/Button";
import { APP_VERSION } from "@/lib/appVersion";

/** Shown in place of a page that crashed. Reports the crash and offers another try. */
export function ErrorScreen({ error }: { error: Error }) {
  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-sm font-medium">Something went wrong</p>
      <p className="max-w-sm text-sm text-muted-foreground">Your saved work is safe. Try again, or tell us if it keeps happening.</p>
      <div className="flex gap-2">
        {/* A full load: Next's own reset would draw the same cached data and crash again */}
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <Button asChild variant="outline">
          <a href={reportProblemUrl({ app: "web", version: APP_VERSION })}>Report a problem</a>
        </Button>
      </div>
    </div>
  );
}
