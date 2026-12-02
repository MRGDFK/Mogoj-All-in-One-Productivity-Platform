import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(72),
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

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  avatar: z.string().url().optional().nullable(),
  preferences: z.record(z.string(), z.unknown()).optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const authUserSchema = z.object({
  id: z.string().cuid(),
  name: z.string(),
  email: z.string().email(),
  avatar: z.string().nullable(),
  preferences: z.record(z.string(), z.unknown()),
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
