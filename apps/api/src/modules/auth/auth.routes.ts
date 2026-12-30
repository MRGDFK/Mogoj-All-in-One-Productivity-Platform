import { Router } from "express";
import {
  registerSchema,
  loginSchema,
  googleLoginSchema,
  updateProfileSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  deleteAccountSchema,
} from "@mogoj/shared";
import { validate } from "../../middlewares/validate.middleware.js";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { csrfMiddleware } from "../../middlewares/csrf.middleware.js";
import { authLimiter, emailLimiter } from "../../middlewares/rateLimit.middleware.js";
import * as authController from "./auth.controller.js";

export const authRouter = Router();

authRouter.get("/signup-status", authController.signupStatus);
authRouter.post("/register", authLimiter, validate({ body: registerSchema }), authController.register);
authRouter.post("/login", authLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post("/google", authLimiter, validate({ body: googleLoginSchema }), authController.google);
authRouter.post("/forgot-password", emailLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
// The emailed token is the authority for these two, so they work signed out and need no CSRF check.
authRouter.post("/reset-password", validate({ body: resetPasswordSchema }), authController.resetPassword);
authRouter.post("/verify-email", validate({ body: verifyEmailSchema }), authController.verifyEmail);
authRouter.post("/resend-verification", authMiddleware, csrfMiddleware, emailLimiter, authController.resendVerification);
// Logout only revokes the refresh token the caller presents, so holding it is the authority.
// It must keep working after the 15-minute CSRF cookie and access token have expired.
authRouter.post("/logout", authController.logout);
// No authLimiter: refresh tokens are 48 random bytes (nothing to guess), and a shared limit
// here would sign out every user behind the same proxy address.
authRouter.post("/refresh", authController.refresh);
authRouter.get("/me", authMiddleware, authController.me);
authRouter.patch(
  "/profile",
  authMiddleware,
  csrfMiddleware,
  validate({ body: updateProfileSchema }),
  authController.updateProfile,
);
authRouter.delete(
  "/account",
  authMiddleware,
  csrfMiddleware,
  validate({ body: deleteAccountSchema }),
  authController.deleteAccount,
);
