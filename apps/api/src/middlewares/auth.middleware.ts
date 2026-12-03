import type { NextFunction, Request, Response } from "express";
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken, type AccessTokenPayload } from "../utils/generateToken.js";
import { isTokenVersionCurrent } from "../utils/tokenVersion.js";
import { ACCESS_TOKEN_COOKIE } from "../utils/cookieOptions.js";
import { parseBearerToken, type AuthVia } from "../utils/clientAuth.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: { id: string };
    authVia?: AuthVia;
  }
}

async function verifyInto(req: Request, token: string, via: AuthVia, next: NextFunction): Promise<void> {
  let payload: AccessTokenPayload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    next(ApiError.unauthorized("Session expired"));
    return;
  }
  try {
    // JWTs are stateless: this lookup is what lets a tokenVersion bump end them early.
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { tokenVersion: true } });
    if (!isTokenVersionCurrent(payload, user)) {
      next(ApiError.unauthorized("Session expired"));
      return;
    }
    req.user = { id: payload.sub };
    req.authVia = via;
    next();
  } catch (err) {
    next(err);
  }
}

// A Bearer header (mobile) wins over the cookie (web). An invalid Bearer
// token is rejected outright rather than falling back to the cookie.
export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const bearer = parseBearerToken(req.header("authorization"));
  if (bearer) {
    void verifyInto(req, bearer, "bearer", next);
    return;
  }

  const token = req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined;

  if (!token) {
    next(ApiError.unauthorized("Not authenticated"));
    return;
  }

  void verifyInto(req, token, "cookie", next);
}
