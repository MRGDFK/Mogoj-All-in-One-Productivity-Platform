import { env } from "../config/env.js";
import { ApiError } from "./ApiError.js";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Sends through Resend. Without a key, development prints the email and production answers 503. */
export async function sendEmail(email: Email): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") throw new ApiError(503, "Email isn't set up yet");
    console.log(`[email not sent: no RESEND_API_KEY]\nTo: ${email.to}\n${email.subject}\n\n${email.text}`);
    return;
  }
  const failed = new ApiError(503, "We couldn't send the email. Try again in a few minutes.");
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, ...email }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    console.error("Email request failed", err);
    throw failed;
  }
  if (!res.ok) {
    console.error(`Resend answered ${res.status}`, await res.text().catch(() => ""));
    throw failed;
  }
}
