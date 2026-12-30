import type { Request, Response } from "express";
import { refreshTokenBodySchema, signupClosedMessage } from "@mogoj/shared";
import type {
  RegisterInput,
  LoginInput,
  GoogleLoginInput,
  UpdateProfileInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  VerifyEmailInput,
  DeleteAccountInput,
} from "@mogoj/shared";
import * as authService from "./auth.service.js";
import * as accountService from "./account.service.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import { ApiError } from "../../utils/ApiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  CSRF_TOKEN_COOKIE,
  accessTokenCookieOptions,
  refreshTokenCookieOptions,
  csrfTokenCookieOptions,
} from "../../utils/cookieOptions.js";
import type { IssuedTokens } from "./auth.service.js";
import { currentSignupStatus } from "./signupGate.js";
import { isMobileClient } from "../../utils/clientAuth.js";

// X-Client-Type: mobile gets tokens in the JSON body and no cookies.
const isMobile = (req: Request) => isMobileClient(req.header("x-client-type"));

function bodyRefreshToken(req: Request): string {
  const parsed = refreshTokenBodySchema.safeParse(req.body);
  if (!parsed.success) throw ApiError.unauthorized("Missing refresh token");
  return parsed.data.refreshToken;
}

function setAuthCookies(res: Response, tokens: IssuedTokens): void {
  res.cookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, accessTokenCookieOptions);
  res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, refreshTokenCookieOptions);
  res.cookie(CSRF_TOKEN_COOKIE, tokens.csrfToken, csrfTokenCookieOptions);
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE, { path: accessTokenCookieOptions.path });
  res.clearCookie(REFRESH_TOKEN_COOKIE, { path: refreshTokenCookieOptions.path });
  res.clearCookie(CSRF_TOKEN_COOKIE, { path: csrfTokenCookieOptions.path });
}

export const signupStatus = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, "Signup status", currentSignupStatus());
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const signup = currentSignupStatus();
  if (!signup.open) throw ApiError.forbidden(signupClosedMessage(signup));
  const input = req.body as RegisterInput;
  const { user, tokens } = await authService.registerUser(input);
  if (isMobile(req)) {
    const { accessToken, refreshToken } = tokens;
    sendSuccess(res, 201, "Account created", { accessToken, refreshToken, user });
    return;
  }
  setAuthCookies(res, tokens);
  sendSuccess(res, 201, "Account created", user);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as LoginInput;
  const { user, tokens } = await authService.loginUser(input);
  if (isMobile(req)) {
    const { accessToken, refreshToken } = tokens;
    sendSuccess(res, 200, "Logged in", { accessToken, refreshToken, user });
    return;
  }
  setAuthCookies(res, tokens);
  sendSuccess(res, 200, "Logged in", user);
});

export const google = asyncHandler(async (req: Request, res: Response) => {
  const { idToken } = req.body as GoogleLoginInput;
  const { user, tokens } = await authService.googleSignIn(idToken);
  if (isMobile(req)) {
    const { accessToken, refreshToken } = tokens;
    sendSuccess(res, 200, "Logged in", { accessToken, refreshToken, user });
    return;
  }
  setAuthCookies(res, tokens);
  sendSuccess(res, 200, "Logged in", user);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  if (isMobile(req)) {
    // The raw refresh token is the proof of ownership; nothing to revoke still logs out.
    const parsed = refreshTokenBodySchema.safeParse(req.body);
    if (parsed.success) await authService.revokeRefreshToken(parsed.data.refreshToken);
    sendSuccess(res, 200, "Logged out", null);
    return;
  }
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  if (refreshToken) {
    await authService.revokeRefreshToken(refreshToken);
  }
  clearAuthCookies(res);
  sendSuccess(res, 200, "Logged out", null);
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  if (isMobile(req)) {
    const { accessToken, refreshToken } = await authService.refreshTokens(bodyRefreshToken(req));
    sendSuccess(res, 200, "Session refreshed", { accessToken, refreshToken });
    return;
  }
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  try {
    if (!refreshToken) throw ApiError.unauthorized("Missing refresh token");
    setAuthCookies(res, await authService.refreshTokens(refreshToken));
    sendSuccess(res, 200, "Session refreshed", null);
  } catch (err) {
    // A definitive failure ends the session in the browser too; otherwise middleware would still see
    // the CSRF cookie and bounce /login back to the app.
    if (err instanceof ApiError && err.statusCode === 401) clearAuthCookies(res);
    throw err;
  }
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getUserById(req.user!.id);
  sendSuccess(res, 200, "Current user", user);
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as UpdateProfileInput;
  const user = await authService.updateUserProfile(req.user!.id, input);
  sendSuccess(res, 200, "Profile updated", user);
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  await accountService.requestPasswordReset((req.body as ForgotPasswordInput).email);
  sendSuccess(res, 200, "If that email has an account, a reset link is on its way", null);
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, password } = req.body as ResetPasswordInput;
  await accountService.resetPassword(token, password);
  clearAuthCookies(res); // every session just ended, this browser's included
  sendSuccess(res, 200, "Password changed", null);
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  await accountService.verifyEmail((req.body as VerifyEmailInput).token);
  sendSuccess(res, 200, "Email confirmed", null);
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  await accountService.sendVerificationEmail(req.user!.id);
  sendSuccess(res, 200, "Confirmation email sent", null);
});

export const deleteAccount = asyncHandler(async (req: Request, res: Response) => {
  await accountService.deleteAccount(req.user!.id, (req.body as DeleteAccountInput).email);
  clearAuthCookies(res);
  sendSuccess(res, 200, "Account deleted", null);
});
