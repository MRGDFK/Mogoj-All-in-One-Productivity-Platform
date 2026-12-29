import { defineConfig, devices } from "@playwright/test";

// Own ports and database, so a running `pnpm dev` is neither used nor disturbed.
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://mogoj:mogoj@localhost:5433/mogoj_test";
const WEB = "http://localhost:3100";

export default defineConfig({
  testDir: ".",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: WEB, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm --filter @mogoj/api exec prisma migrate deploy && pnpm --filter @mogoj/api exec tsx src/listen.ts",
      url: "http://localhost:4100/health",
      env: {
        DATABASE_URL,
        DIRECT_URL: DATABASE_URL,
        PORT: "4100",
        NODE_ENV: "test",
        WEB_ORIGIN: WEB,
        ALLOW_REGISTRATION: "true",
        JWT_ACCESS_SECRET: "e2e-only-access-secret-at-least-32-chars",
        JWT_REFRESH_SECRET: "e2e-only-refresh-secret-at-least-32-chars",
        CSRF_SECRET: "e2e-only-csrf-secret-at-least-32-chars",
      },
    },
    { command: "pnpm --filter @mogoj/web exec next start -p 3100", url: `${WEB}/login` },
  ],
});
