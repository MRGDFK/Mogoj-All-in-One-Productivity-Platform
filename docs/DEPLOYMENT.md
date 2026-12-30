# Deployment (Vercel + Neon)

Two Vercel projects from this monorepo, plus a Neon Postgres database. Names only below, never commit values.

## Vercel project: API (root directory `apps/api`)

`vercel.json` runs `migrate:vercel` (production builds only, see below), then `prisma generate`, bundles `src/app.ts` with tsup into `dist/app.js` (inlining `@mogoj/shared`), and pins the region to `sin1`. The Vercel entry is `apps/api/index.js`, which re-exports that bundle so Vercel's own TS compile is skipped. `src/listen.ts` is local-only. Enable "Include source files outside of the Root Directory" (Project → Settings → Build and Deployment → Root Directory) on both projects. Don't set `NODE_ENV` as a Vercel env var: it makes the install skip devDependencies (prisma, tsup), and Vercel already sets it at runtime.

| Env var | Notes |
|---|---|
| `DATABASE_URL` | Neon **pooled** connection string |
| `DIRECT_URL` | Neon **direct** (non-pooled) string, used by `prisma migrate`. Must be set in the **Production** scope: production builds migrate with it |
| `WEB_ORIGIN` | The web project's public URL |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET` | Each at least 32 chars. Changing `JWT_REFRESH_SECRET` keeps sessions, but a refresh whose response was lost just before the change must sign in again |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS` | Optional. Defaults `15m` and `30` (sliding: each refresh renews it). Leave unset or set 30 |
| `ALLOW_REGISTRATION` | `false` closes `POST /auth/register` (defaults to closed in production) and Google sign-up for new emails |
| `REGISTRATION_OPENS_AT` | Optional: keeps signup closed until this moment (ISO with offset) when `ALLOW_REGISTRATION` is `true`. Defaults to `2027-01-01T00:00:00+06:00` in production. Opens by itself, no redeploy. Check with `GET /api/v1/auth/signup-status`: `opensAt` is a date while it waits, `null` with `open: false` when `ALLOW_REGISTRATION` is off |
| `GOOGLE_CLIENT_IDS` | Optional: Google OAuth client IDs (comma-separated). Defaults to Mogoj's Web client in `config/env.ts` |
| `RESEND_API_KEY` | Password reset and confirmation emails ([resend.com](https://resend.com), with `mogoj.app` verified as a sending domain). Without it, those requests return 503 in production |
| `EMAIL_FROM` | Optional. Defaults to `Mogoj <no-reply@mogoj.app>` |
| `SENTRY_DSN` | Optional: crash reports for the API. Unset, errors only go to the function log |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | Optional; without all five, `POST /resources/upload-url` returns 503 |

## Vercel project: Web (root directory `apps/web`)

| Env var | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/api/v1` (relative; requests go through the rewrite) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional override; defaults to Mogoj's Web client. Add the production origin under the client's Authorized JavaScript origins |
| `API_ORIGIN` | The API project's public URL, no trailing slash. Read at build time; it must stay listed under `env` in `turbo.json` or Turbo strips it and the rewrite is missing |

| `NEXT_PUBLIC_SENTRY_DSN` | Optional: crash reports from browsers |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Optional, all three together: the build uploads source maps so reports show real file names. A failed upload doesn't fail the build. Listed in `turbo.json` for the same reason as `API_ORIGIN` |

"Automatically expose System Environment Variables" must be on (the default): it supplies the version shown in crash reports and support emails.

## Checks before production

`.github/workflows/ci.yml` runs three jobs on every push: `code` (typecheck, lint, unit), `api` (integration tests on real Postgres) and `browser` (Playwright). They only hold back a deploy when they are selected under **Settings → Deployment Checks** in both Vercel projects, so keep the job names stable.

## Crash reports (Sentry)

Three Sentry projects: API (Node), web (Browser JavaScript), phone (React Native). Turn on **Prevent Storing of IP Addresses** in each one's Security & Privacy settings. Reports are stripped by `packages/shared/src/errorReport.ts` before they leave the device: account ID only, no quoted text, emails, query strings, clicks or console output. Native Android crashes don't pass through that function, but they hold no app content.

## Mobile app (Android APK + over-the-air updates)

Run from `apps/mobile`, signed in with `eas login`. If a change needs a new API route or field, deploy the API first.

| Change | Command |
|---|---|
| JS only: screens, logic, styling, images used by screens | `pnpm update:preview --message "What changed"`, then `pnpm update:sourcemaps` so its crash reports are readable |
| Native: new native library, `app.json`, `plugins/`, app icon, Expo SDK | `eas build --profile preview --platform android`, then install the APK over the current app |

- Before the first build with Sentry, set `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` in the EAS `preview` environment (`eas env:set`; make the token `sensitive`, not `secret`, so updates from your Mac can upload source maps too). Without the last three, the Android build stops at the source map upload.
- An update downloads when the app opens and is used on the next full restart (close it, then reopen).
- It publishes the files on your Mac, committed or not. Run `pnpm typecheck && pnpm lint` and the tests first.
- Use the script, not a bare `eas update`: without `--environment`, `.env.local` is bundled and the phone could be pointed at your Mac instead of the live API.
- `runtimeVersion` is a fingerprint of the native code, so an update only reaches APKs with matching native code. The fingerprint also covers `apps/mobile/.gitignore` and the `scripts` in its `package.json`, so editing those needs a new APK too. If an update doesn't arrive, that's the first thing to suspect.
- Undo a bad update: `eas update:rollback`.

## Deploy order

1. Create the Neon database; copy the pooled and direct strings.
2. Run migrations (below).
3. Deploy the API project; check `GET /health`.
4. Deploy the web project with `API_ORIGIN` set to the API URL.
5. Set the API's `WEB_ORIGIN` to the web URL and redeploy the API if it changed.

## Migrations against Neon

**Automatic on production builds.** The API build starts with `pnpm run migrate:vercel`, which runs `prisma migrate deploy` only when `VERCEL_ENV=production` and prints "skip" for preview and local builds. Pending migrations are applied before the new code goes live: Vercel only switches traffic after a successful build, so a failed migration fails the deployment and the previous version keeps serving. Prisma's advisory lock serializes concurrent builds. `migrate deploy` only applies pending migrations; it never resets, drops or creates migrations.

**Every migration must work with the code that is currently live** (expand, then contract). The migration runs while the old version is still serving, and Vercel's instant rollback restores code but not the schema.
- One deploy: add a nullable column, a new table or an index.
- Two deploys: rename/drop a column or make it NOT NULL. First deploy adds the new shape plus code that handles both; second deploy removes the old shape.
- Never edit an applied migration, and never run `migrate reset` or `db push` against Neon.

If the Preview scope points at the production database, previews of branches with new schema will fail (the guard keeps them from migrating it). Use a Neon branch for previews if you need them working.

**Manual run** (status checks, or applying without a deploy), with `DATABASE_URL` and `DIRECT_URL` exported for Neon in that shell only:

```bash
pnpm --filter @mogoj/api exec prisma migrate status
pnpm db:migrate:deploy
```

Seeding (`pnpm db:seed`) creates the demo user with a known password; do not run it against production.
