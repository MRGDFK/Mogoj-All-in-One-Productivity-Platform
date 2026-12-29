import bcrypt from "bcryptjs";
import type { User } from "@prisma/client";
import { prisma } from "../../config/db.js";
import { env } from "../../config/env.js";
import { r2 } from "../../config/r2.js";
import { ApiError } from "../../utils/ApiError.js";
import { createEmailToken, emailTokenMatches, emailTokenUserId } from "../../utils/emailToken.js";
import { sendEmail } from "../../utils/sendEmail.js";
import { deleteUserFiles } from "./userFiles.js";

// The token sits after "#", which browsers never send to servers, so it stays out of logs and referrers.
const link = (page: string, token: string) => `${env.WEB_ORIGIN}/${page}#token=${token}`;

async function userFromToken(purpose: "reset" | "verify", token: string): Promise<User> {
  const id = emailTokenUserId(token);
  const user = id ? await prisma.user.findUnique({ where: { id } }) : null;
  if (!user || !emailTokenMatches(purpose, token, user)) {
    throw ApiError.badRequest("This link has expired or was already used. Ask for a new one.");
  }
  return user;
}

export async function sendVerificationEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.emailVerifiedAt) return;
  await sendEmail({
    to: user.email,
    subject: "Confirm your email for Mogoj",
    text: `Welcome to Mogoj!\n\nConfirm this is your email address:\n${link("verify-email", createEmailToken("verify", user))}\n\nThe link works for 7 days. If you didn't create a Mogoj account, ignore this email.`,
  });
}

export async function verifyEmail(token: string): Promise<void> {
  const user = await userFromToken("verify", token);
  await prisma.user.updateMany({ where: { id: user.id, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
}

/** Resolves the same way whether or not the account exists. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;
  await sendEmail({
    to: user.email,
    subject: "Reset your Mogoj password",
    text: `Someone asked to reset the password for this Mogoj account.\n\nChoose a new password:\n${link("reset-password", createEmailToken("reset", user))}\n\nThe link works once, for 30 minutes. If this wasn't you, ignore this email and nothing changes.`,
  });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const user = await userFromToken("reset", token);
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    // Matching the version the link was made for lets only one of two racing requests through.
    const { count } = await tx.user.updateMany({
      where: { id: user.id, tokenVersion: user.tokenVersion },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 }, // ends access tokens; refresh tokens are revoked below
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(), // the link reached them, so the address is theirs
      },
    });
    if (count === 0) throw ApiError.badRequest("This link has expired or was already used. Ask for a new one.");
    await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  });
}

/** Permanent. Files go first: if storage fails the account is still there and the person can try again. */
export async function deleteAccount(userId: string, confirmEmail: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  if (user.email.toLowerCase() !== confirmEmail) throw ApiError.badRequest("That isn't the email on this account");
  if (r2) await deleteUserFiles(r2.client, r2.bucket, userId);
  // Every table that belongs to a user cascades from this row.
  await prisma.user.delete({ where: { id: userId } });
}
