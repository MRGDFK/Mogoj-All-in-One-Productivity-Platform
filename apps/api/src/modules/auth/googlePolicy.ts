export type GoogleSignInDecision =
  | { kind: "login"; userId: string }
  | { kind: "link"; userId: string }
  | { kind: "create" }
  | { kind: "reject"; reason: "unverified" | "registrationDisabled" };

/** What a verified Google ID token may do: the Google `sub` is the identity, the email only matches on first sign-in. */
export function decideGoogleSignIn(input: {
  linkedUserId: string | null;
  emailUserId: string | null;
  emailVerified: boolean;
  allowRegistration: boolean;
}): GoogleSignInDecision {
  if (input.linkedUserId) return { kind: "login", userId: input.linkedUserId };
  if (!input.emailVerified) return { kind: "reject", reason: "unverified" };
  if (input.emailUserId) return { kind: "link", userId: input.emailUserId };
  return input.allowRegistration ? { kind: "create" } : { kind: "reject", reason: "registrationDisabled" };
}
