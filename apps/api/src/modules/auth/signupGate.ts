import { signupStatus } from "@mogoj/shared";
import { env } from "../../config/env.js";

/** Whether new accounts may be created right now, by email or Google. */
export const currentSignupStatus = () =>
  signupStatus({ allowed: env.ALLOW_REGISTRATION, opensAt: env.REGISTRATION_OPENS_AT, now: new Date() });
