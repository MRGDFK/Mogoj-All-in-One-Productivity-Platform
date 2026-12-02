import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";

const clientIds = env.GOOGLE_CLIENT_IDS?.split(",").map((id) => id.trim()).filter(Boolean) ?? [];
const client = new OAuth2Client();

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

/** Verifies signature, expiry, issuer and audience of a Google ID token. */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity> {
  if (clientIds.length === 0) throw new ApiError(503, "Google sign-in is not configured");
  let payload;
  try {
    payload = (await client.verifyIdToken({ idToken, audience: clientIds })).getPayload();
  } catch {
    throw ApiError.unauthorized("Invalid Google sign-in");
  }
  if (!payload?.sub || !payload.email) throw ApiError.unauthorized("Invalid Google sign-in");
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
    name: payload.name ?? null,
    picture: payload.picture ?? null,
  };
}
