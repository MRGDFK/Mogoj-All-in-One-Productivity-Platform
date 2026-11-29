import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken } from "../utils/generateToken.js";
import { ACCESS_TOKEN_COOKIE } from "../utils/cookieOptions.js";
import { parseBearerToken, type AuthVia } from "../utils/clientAuth.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: { id: string };
    authVia?: AuthVia;
  }
}

function verifyInto(req: Request, token: string, via: AuthVia, next: NextFunction): void {
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub };
    req.authVia = via;
    next();
  } catch {
    next(ApiError.unauthorized("Session expired"));
  }
}

// A Bearer header (mobile) wins over the cookie (web). An invalid Bearer
// token is rejected outright rather than falling back to the cookie.
export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const bearer = parseBearerToken(req.header("authorization"));
  if (bearer) {
    verifyInto(req, bearer, "bearer", next);
    return;
  }

  const token = req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined;

  if (!token) {
    next(ApiError.unauthorized("Not authenticated"));
    return;
  }

  verifyInto(req, token, "cookie", next);
}

// For routes that don't require auth (logout): verify a Bearer token if one
// is sent so CSRF can be skipped for mobile; otherwise do nothing.
export function bearerAuthIfPresent(req: Request, _res: Response, next: NextFunction): void {
  const bearer = parseBearerToken(req.header("authorization"));
  if (!bearer) {
    next();
    return;
  }
  verifyInto(req, bearer, "bearer", next);
}
