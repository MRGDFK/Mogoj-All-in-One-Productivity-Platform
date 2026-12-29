import type { NextFunction, Request, Response } from "express";
import type { ApiErrorResponse } from "@mogoj/shared";
import { ApiError } from "../utils/ApiError.js";
import { env } from "../config/env.js";
import { reportError } from "../utils/reportError.js";

/** Express's own "bad request" errors (malformed JSON, body too large) carry a 4xx status. */
function clientErrorStatus(err: unknown): number | null {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" && status >= 400 && status < 500 ? status : null;
}

export async function errorMiddleware(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    const body: ApiErrorResponse = {
      success: false,
      message: err.message,
      ...(err.errors && { errors: err.errors }),
    };
    res.status(err.statusCode).json(body);
    return;
  }

  const badRequest = clientErrorStatus(err);
  if (badRequest) {
    const body: ApiErrorResponse = { success: false, message: badRequest === 413 ? "That's too large to save" : "Invalid request" };
    res.status(badRequest).json(body);
    return;
  }

  console.error(err);
  await reportError(err, req);
  const body: ApiErrorResponse = {
    success: false,
    message:
      env.NODE_ENV === "production"
        ? "Internal server error"
        : err instanceof Error
          ? err.message
          : "Internal server error",
  };
  res.status(500).json(body);
}
