import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  WEB_ORIGIN: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  // Sliding: every refresh issues a new token with a fresh expiry.
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CSRF_SECRET: z.string().min(32),
  // Optional: without all five, POST /resources/upload-url returns 503.
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET_NAME: z.string().min(1).optional(),
  R2_PUBLIC_URL: z.string().url().optional(),
  // Comma-separated OAuth client IDs whose Google ID tokens we accept. Public values, so Mogoj's
  // Web client is the default; set the env var to replace it.
  GOOGLE_CLIENT_IDS: z.string().min(1).default("801080388796-l4nf0jbv8pmlmu9kv6shg1h8vkh68e7h.apps.googleusercontent.com"),
  // Password reset and confirmation emails. Unset: printed in dev, 503 in production.
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).default("Mogoj <no-reply@mogoj.app>"),
  // Crash reports. Unset: errors only go to the server log.
  SENTRY_DSN: z.string().url().optional(),
  // Unset: open in dev, closed in production.
  ALLOW_REGISTRATION: z.enum(["true", "false"]).optional(),
  // Delays signup when ALLOW_REGISTRATION is on. Unset: LAUNCH in production, no delay elsewhere.
  REGISTRATION_OPENS_AT: z.string().datetime({ offset: true }).optional(),
});

// The announced launch: midnight on January 1 in Bangladesh.
const LAUNCH = "2027-01-01T00:00:00+06:00";

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

export const env = {
  ...parsed.data,
  ALLOW_REGISTRATION: (parsed.data.ALLOW_REGISTRATION ?? String(parsed.data.NODE_ENV !== "production")) === "true",
  REGISTRATION_OPENS_AT: parsed.data.REGISTRATION_OPENS_AT ?? (parsed.data.NODE_ENV === "production" ? LAUNCH : undefined),
};
