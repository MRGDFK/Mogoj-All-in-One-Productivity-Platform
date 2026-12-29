import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

// These tests write and delete real rows: refuse to run against anything but a test database.
const dbName = new URL(process.env.DATABASE_URL ?? "postgres://none/none").pathname.slice(1);
assert.match(dbName, /_test$/, `Refusing to run integration tests against "${dbName}". Use pnpm test:integration`);
process.env.ALLOW_REGISTRATION = "true";

const { default: app } = await import("../app.js");
export const { prisma } = await import("../config/db.js");

const server = app.listen(0);
await new Promise<void>((resolve) => server.once("listening", resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

export async function close() {
  server.close();
  await prisma.$disconnect();
}

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export interface Reply {
  status: number;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test helper: each test asserts the shape it needs
  data: any;
}

export async function send(method: Method, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Client-Type": "mobile", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, data: text ? JSON.parse(text).data : null };
}

export async function signUp(label: string) {
  const email = `${label}-${crypto.randomUUID()}@example.test`;
  const password = "correct-horse-battery";
  const res = await send("POST", "/auth/register", { name: label, email, password });
  assert.equal(res.status, 201, res.text);
  const as = (method: Method, path: string, body?: unknown) =>
    send(method, path, body, { Authorization: `Bearer ${res.data.accessToken}` });
  return { id: res.data.user.id as string, email, password, refreshToken: res.data.refreshToken as string, as };
}
export type TestUser = Awaited<ReturnType<typeof signUp>>;
