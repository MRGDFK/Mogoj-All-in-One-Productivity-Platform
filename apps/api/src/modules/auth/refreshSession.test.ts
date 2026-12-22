import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { ApiError } from "../../utils/ApiError.js";
import { hashToken } from "../../utils/generateToken.js";

interface Row { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }
let rows: Row[] = [];

// In-memory stand-in for the two tables a refresh touches. Transactions run one at a time, like
// Postgres row locks would make them for the same token.
let queue: Promise<unknown> = Promise.resolve();
const refreshToken = {
  findMany: async ({ where }: { where: { tokenHash: { in: string[] } } }) =>
    rows.filter((r) => where.tokenHash.in.includes(r.tokenHash)).map((r) => ({ ...r })),
  create: async ({ data }: { data: Omit<Row, "id" | "revokedAt"> }) => {
    assert.ok(!rows.some((r) => r.tokenHash === data.tokenHash), "tokenHash is unique");
    rows.push({ id: `t${rows.length}`, revokedAt: null, ...data });
  },
  updateMany: async ({ where, data }: { where: { id?: string; userId?: string; tokenHash?: { in: string[] } }; data: { revokedAt: Date } }) => {
    const hit = rows.filter(
      (r) =>
        r.revokedAt === null &&
        (!where.id || r.id === where.id) &&
        (!where.userId || r.userId === where.userId) &&
        (!where.tokenHash || where.tokenHash.in.includes(r.tokenHash)),
    );
    for (const r of hit) r.revokedAt = data.revokedAt;
    return { count: hit.length };
  },
};
const fake = {
  refreshToken,
  user: { findUniqueOrThrow: async () => ({ tokenVersion: 0 }) },
  $transaction: (fn: (tx: unknown) => Promise<unknown>) => {
    const run = queue.then(() => fn(fake));
    queue = run.catch(() => {});
    return run;
  },
};
globalThis.__prisma = fake as unknown as PrismaClient;
const { refreshTokens, revokeRefreshToken } = await import("./auth.service.js");

const seed = (raw: string, userId = "u1") =>
  rows.push({ id: raw, userId, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 86_400_000), revokedAt: null });
const isLive = (raw: string) => rows.find((r) => r.tokenHash === hashToken(raw))?.revokedAt === null;
const unauthorized = (e: unknown) => e instanceof ApiError && e.statusCode === 401;

beforeEach(() => {
  rows = [];
  seed("phone");
  seed("laptop");
});

test("a lost response: retrying the old token returns the same new token and no device is signed out", async () => {
  const lost = await refreshTokens("phone");
  const retry = await refreshTokens("phone");
  assert.equal(retry.refreshToken, lost.refreshToken);
  assert.ok(retry.accessToken);
  assert.ok(isLive(retry.refreshToken));
  assert.ok(isLive("laptop"));
});

test("two clients refreshing the same token at once both succeed with the same new token", async () => {
  const [a, b] = await Promise.all([refreshTokens("phone"), refreshTokens("phone")]);
  assert.equal(a.refreshToken, b.refreshToken);
  assert.equal(rows.length, 3);
});

test("the replayed token keeps rotating normally", async () => {
  await refreshTokens("phone");
  const second = await refreshTokens("phone");
  const third = await refreshTokens(second.refreshToken);
  assert.notEqual(third.refreshToken, second.refreshToken);
  assert.ok(isLive(third.refreshToken));
});

test("reusing a token after its successor was used revokes every session", async () => {
  const next = await refreshTokens("phone");
  await refreshTokens(next.refreshToken);
  await assert.rejects(refreshTokens("phone"), unauthorized);
  assert.ok(rows.every((r) => r.revokedAt !== null));
});

test("logging out with an old token also ends the successor the client never received", async () => {
  const lost = await refreshTokens("phone");
  await revokeRefreshToken("phone");
  assert.ok(!isLive(lost.refreshToken));
  await assert.rejects(refreshTokens("phone"), unauthorized);
  assert.ok(isLive("laptop"));
});

test("an unknown token is rejected and touches nobody", async () => {
  await assert.rejects(refreshTokens("made-up"), unauthorized);
  assert.ok(isLive("phone") && isLive("laptop"));
});
