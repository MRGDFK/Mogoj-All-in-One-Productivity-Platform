import { z } from "zod";
import { newPasswordSchema } from "../password";
import { PREFERENCES_MAX_CHARS } from "./document.schema";

export const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().toLowerCase(),
  password: newPasswordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

// Google Identity Services (web) / Google Sign-In (mobile) ID token, verified by the API.
export const googleLoginSchema = z.object({
  idToken: z.string().min(1),
});
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;

// Mobile clients (X-Client-Type: mobile) send the refresh token in the body
// of /auth/refresh and /auth/logout instead of a cookie.
export const refreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenBody = z.infer<typeof refreshTokenBodySchema>;

export const forgotPasswordSchema = z.object({ email: z.string().email().toLowerCase() });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** `token` comes from the emailed link. */
export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(2000),
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = resetPasswordSchema.pick({ token: true });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

/** Typing the account's own email confirms the deletion. */
export const deleteAccountSchema = forgotPasswordSchema;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  avatar: z.string().url().max(2048).optional().nullable(),
  preferences: z
    .record(z.string(), z.unknown())
    .refine((p) => JSON.stringify(p).length <= PREFERENCES_MAX_CHARS, "Preferences are too large")
    .optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const authUserSchema = z.object({
  id: z.string().cuid(),
  name: z.string(),
  email: z.string().email(),
  avatar: z.string().nullable(),
  preferences: z.record(z.string(), z.unknown()),
  /** null: not confirmed yet. Missing on profiles the phone saved before this existed. */
  emailVerifiedAt: z.date().nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

// Body of /auth/login, /auth/register (user set) and /auth/refresh (no user)
// for X-Client-Type: mobile. Web clients get cookies instead.
export interface MobileTokenPair {
  accessToken: string;
  refreshToken: string;
}
export interface MobileAuthResponse extends MobileTokenPair {
  user: AuthUser;
}
