import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { NEW_USER_PREFERENCES, signupClosedMessage, type RegisterInput, type LoginInput, type UpdateProfileInput } from "@mogoj/shared";
import { prisma } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  signAccessToken,
  generateOpaqueToken,
  hashToken,
  successorToken,
} from "../../utils/generateToken.js";
import { env } from "../../config/env.js";
import { toJsonInput } from "../../utils/prismaJson.js";
import { decideRefresh } from "./refreshPolicy.js";
import { decideGoogleSignIn } from "./googlePolicy.js";
import { currentSignupStatus } from "./signupGate.js";
import { verifyGoogleIdToken } from "./googleIdentity.js";
import { sendVerificationEmail } from "./account.service.js";

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  preferences: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

async function signSession(userId: string): Promise<Pick<IssuedTokens, "accessToken" | "csrfToken">> {
  const { tokenVersion } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { tokenVersion: true } });
  return { accessToken: signAccessToken(userId, tokenVersion), csrfToken: crypto.randomBytes(24).toString("hex") };
}

const refreshTokenRow = (userId: string, rawToken: string) => ({
  userId,
  tokenHash: hashToken(rawToken),
  expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
});

async function issueTokens(userId: string): Promise<IssuedTokens> {
  const session = await signSession(userId);
  const refreshToken = generateOpaqueToken();
  await prisma.refreshToken.create({ data: refreshTokenRow(userId, refreshToken) });
  return { ...session, refreshToken };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw ApiError.conflict("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash, preferences: toJsonInput(NEW_USER_PREFERENCES) },
    select: PUBLIC_USER_SELECT,
  });

  // The account works without it, and Settings can send it again.
  await sendVerificationEmail(user.id).catch((err) => console.error("Confirmation email failed", err));

  const tokens = await issueTokens(user.id);
  return { user, tokens };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  // Google-only accounts have no password: same generic error, no hint which accounts exist.
  const valid = user.passwordHash !== null && (await bcrypt.compare(input.password, user.passwordHash));
  if (!valid) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const tokens = await issueTokens(user.id);
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return { user: publicUser, tokens };
}

export async function googleSignIn(idToken: string) {
  const google = await verifyGoogleIdToken(idToken);
  const [linked, emailUser] = await Promise.all([
    prisma.authAccount.findUnique({
      where: { provider_providerAccountId: { provider: "google", providerAccountId: google.sub } },
    }),
    prisma.user.findUnique({ where: { email: google.email }, select: { id: true } }),
  ]);
  const signup = currentSignupStatus();
  const decision = decideGoogleSignIn({
    linkedUserId: linked?.userId ?? null,
    emailUserId: emailUser?.id ?? null,
    emailVerified: google.emailVerified,
    allowRegistration: signup.open,
  });
  const account = { provider: "google", providerAccountId: google.sub };

  let userId: string;
  switch (decision.kind) {
    case "reject":
      throw decision.reason === "unverified"
        ? ApiError.unauthorized("Your Google email isn't verified")
        : ApiError.forbidden(signupClosedMessage(signup));
    case "login":
      userId = decision.userId;
      break;
    case "link":
      // Registration never verified the email, so whoever set the password may not own it:
      // Google proves ownership, so drop that password and end every existing session.
      await prisma.$transaction([
        prisma.authAccount.create({ data: { ...account, userId: decision.userId } }),
        // tokenVersion bump: access tokens are stateless, so this is what ends them too.
        prisma.user.update({ where: { id: decision.userId }, data: { passwordHash: null, tokenVersion: { increment: 1 }, emailVerifiedAt: new Date() } }),
        prisma.refreshToken.updateMany({
          where: { userId: decision.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      userId = decision.userId;
      break;
    case "create": {
      const created = await prisma.user.create({
        data: {
          name: (google.name ?? google.email.split("@")[0]!).slice(0, 100),
          email: google.email,
          avatar: google.picture,
          emailVerifiedAt: new Date(),
          preferences: toJsonInput(NEW_USER_PREFERENCES),
          authAccounts: { create: account },
        },
        select: { id: true },
      });
      userId = created.id;
      break;
    }
  }

  // Existing accounts get the Google photo too, without overwriting one they already have.
  if (google.picture && decision.kind !== "create") {
    await prisma.user.updateMany({ where: { id: userId, avatar: null }, data: { avatar: google.picture } });
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: PUBLIC_USER_SELECT });
  return { user, tokens: await issueTokens(userId) };
}

export async function refreshTokens(rawRefreshToken: string): Promise<IssuedTokens> {
  const nextToken = successorToken(rawRefreshToken);
  const hashes = [rawRefreshToken, nextToken, successorToken(nextToken)].map(hashToken);
  const rows = await prisma.refreshToken.findMany({ where: { tokenHash: { in: hashes } } });
  const [token, successor, afterSuccessor] = hashes.map((hash) => rows.find((r) => r.tokenHash === hash) ?? null);

  const decision = decideRefresh(
    { token: token ?? null, successor: successor ?? null, successorUsed: Boolean(afterSuccessor) },
    new Date(),
  );
  if (!token || decision === "reject") throw ApiError.unauthorized("Invalid refresh token");
  if (decision === "revokeAll") {
    await prisma.refreshToken.updateMany({
      where: { userId: token.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw ApiError.unauthorized("Invalid refresh token");
  }

  if (decision === "rotate") {
    // One transaction: a crash between the two writes would end the session with no replacement.
    const rotated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: { id: token.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (claimed.count === 0) return false;
      await tx.refreshToken.create({ data: refreshTokenRow(token.userId, nextToken) });
      return true;
    });
    // A concurrent refresh or logout got there first; the token is revoked now, so this can't loop.
    if (!rotated) return refreshTokens(rawRefreshToken);
  }

  return { ...(await signSession(token.userId)), refreshToken: nextToken };
}

export async function revokeRefreshToken(rawRefreshToken: string): Promise<void> {
  // The successor too: the client may be signing out with a token whose replacement it never received.
  const hashes = [rawRefreshToken, successorToken(rawRefreshToken)].map(hashToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash: { in: hashes }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getUserById(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: PUBLIC_USER_SELECT });
  if (!user) throw ApiError.notFound("User not found");
  return user;
}

export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.avatar !== undefined && { avatar: input.avatar }),
      ...(input.preferences !== undefined && { preferences: toJsonInput(input.preferences) }),
    },
    select: PUBLIC_USER_SELECT,
  });

  return user;
}
