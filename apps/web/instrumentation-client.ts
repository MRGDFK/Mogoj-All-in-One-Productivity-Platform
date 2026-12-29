import * as Sentry from "@sentry/browser";
import { cleanErrorReport } from "@mogoj/shared";
import { APP_VERSION } from "@/lib/appVersion";

const KEPT_INTEGRATIONS = ["EventFilters", "FunctionToString", "BrowserApiErrors", "GlobalHandlers", "LinkedErrors", "Dedupe", "HttpContext"];

// Next runs this before the app starts, so early crashes count too. No DSN (local dev): no reports.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    release: APP_VERSION,
    // The others record clicks, console output and visits.
    integrations: (defaults) => defaults.filter((i) => KEPT_INTEGRATIONS.includes(i.name)),
    dataCollection: { userInfo: false },
    beforeSend: (event) => cleanErrorReport(event),
  });
}
