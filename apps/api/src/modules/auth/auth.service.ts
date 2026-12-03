import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { NEW_USER_PREFERENCES, type RegisterInput, type LoginInput, type UpdateProfileInput } from "@mogoj/shared";
import { prisma } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  signAccessToken,
  generateOpaqueToken,
  hashToken,
} from "../../utils/generateToken.js";
import { env } from "../../config/env.js";
import { toJsonInput } from "../../utils/prismaJson.js";
import { decideRefresh } from "./refreshPolicy.js";
import { decideGoogleSignIn } from "./googlePolicy.js";
import { verifyGoogleIdToken } from "./googleIdentity.js";

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  preferences: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

async function issueTokens(userId: string): Promise<IssuedTokens> {
  const { tokenVersion } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { tokenVersion: true } });
  const accessToken = signAccessToken(userId, tokenVersion);
  const refreshToken = generateOpaqueToken();
  const csrfToken = crypto.randomBytes(24).toString("hex");

  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken, csrfToken };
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
  const decision = decideGoogleSignIn({
    linkedUserId: linked?.userId ?? null,
    emailUserId: emailUser?.id ?? null,
    emailVerified: google.emailVerified,
    allowRegistration: env.ALLOW_REGISTRATION,
  });
  const account = { provider: "google", providerAccountId: google.sub };

  let userId: string;
  switch (decision.kind) {
    case "reject":
      throw decision.reason === "unverified"
        ? ApiError.unauthorized("Your Google email isn't verified")
        : ApiError.forbidden("Registration is disabled");
    case "login":
      userId = decision.userId;
      break;
    case "link":
      // Registration never verified the email, so whoever set the password may not own it:
      // Google proves ownership, so drop that password and end every existing session.
      await prisma.$transaction([
        prisma.authAccount.create({ data: { ...account, userId: decision.userId } }),
        // tokenVersion bump: access tokens are stateless, so this is what ends them too.
        prisma.user.update({ where: { id: decision.userId }, data: { passwordHash: null, tokenVersion: { increment: 1 } } }),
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

export async function refreshTokens(rawRefreshToken: string): Promise<{ userId: string } & IssuedTokens> {
  const tokenHash = hashToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  const decision = decideRefresh(existing, new Date());
  if (decision !== "rotate" || !existing) {
    // Reuse of a token rotated outside the grace window: treat as possible theft
    // and revoke every outstanding token for that user.
    if (decision === "revokeAll" && existing) {
      await prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    // Another client rotated this token moments ago; its cookie/store already holds the new one.
    if (decision === "race") throw ApiError.conflict("Session was just refreshed");
    throw ApiError.unauthorized("Invalid refresh token");
  }

  // Claim the rotation atomically: of two concurrent requests with the same token, only one wins;
  // the other is the same race as a moments-ago rotation (409, no second token family).
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: existing.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (claimed.count === 0) throw ApiError.conflict("Session was just refreshed");

  const tokens = await issueTokens(existing.userId);
  return { userId: existing.userId, ...tokens };
}

export async function revokeRefreshToken(rawRefreshToken: string, userId?: string): Promise<void> {
  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null, ...(userId && { userId }) },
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
