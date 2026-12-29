import type { Request } from "express";
import { cleanErrorReport } from "@mogoj/shared";
import { env } from "../config/env.js";

const KEPT_INTEGRATIONS = ["EventFilters", "FunctionToString", "LinkedErrors", "Dedupe", "ContextLines"];

// Loaded on the first crash, not at startup: it would add about 0.4s to every cold start.
async function start(dsn: string) {
  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? env.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    // The others watch requests, queries and logs, which hold what users write.
    integrations: (defaults) => defaults.filter((i) => KEPT_INTEGRATIONS.includes(i.name)),
    enableRuntimeChannelInjection: false,
    dataCollection: { userInfo: false, stackFrameVariables: false, hostName: false },
    beforeSend: (event) => cleanErrorReport(event),
  });
  return Sentry;
}
let started: ReturnType<typeof start> | undefined;

/** Sends a crash to Sentry (when SENTRY_DSN is set). Never throws. Await it before replying: Vercel may pause the function right after. */
export async function reportError(err: unknown, req: Request): Promise<void> {
  if (!env.SENTRY_DSN) return;
  try {
    const Sentry = await (started ??= start(env.SENTRY_DSN));
    const code = (err as { code?: unknown } | null)?.code;
    Sentry.captureException(err, {
      user: req.user && { id: req.user.id },
      tags: { route: `${req.method} ${req.originalUrl.split("?")[0]}`, ...(typeof code === "string" && { code }) },
    });
    await Sentry.flush(2000);
  } catch (failure) {
    started = undefined;
    console.error("Couldn't report the error to Sentry:", failure);
  }
}
