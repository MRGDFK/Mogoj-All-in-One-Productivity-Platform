# TDD evidence: security audit fixes (2026-12-04)

**Source:** security audit run-1 (`~/security-audit-skill/mogoj/run-1/`, 7 `needs_validation` leads) and the approved plan in the session (A: `tokenVersion` column approved; B: the upload path is the icon picker's "Upload" tab; C: limits chosen after analysis).
**Branch:** `fix/security-audit-findings`. RED `fcf1c8d`, GREEN `437cd8f`.
**Runner:** Node's built-in test runner through the api workspace's `tsx` (the CLAUDE.md command). There is no coverage tool in the repo yet (roadmap M1), so no coverage percentage is reported.

## User journeys

1. As a user following a login link, I always land on a Mogoj page after signing in, never on another site.
2. As a user uploading an icon, I can only store the image types the app allows.
3. As someone sharing a phone, my unsynced captures and cached lists never reach the next account that signs in.
4. As a user who clicks Log out after being idle, my session really ends.
5. As a user, someone else's failed logins from the same network do not lock me out or sign me out.
6. As a user whose email was pre-registered by someone else, linking my Google account ends their access immediately.
7. As the operator, one account cannot fill the shared database with oversized documents.

## Task report

| # | Fix | RED (before) | GREEN (after) |
|---|---|---|---|
| 1 | `apps/web/lib/safeRedirect.ts` resolves `from` with `URL` and requires the same origin | Test: `'/\t/evil.example'` returned unchanged. Chrome: login via `/login?from=%2F%09%2Fexample.invalid` went to `http://example.invalid/` | Tests pass (tab, LF, CR, backslash variants; hash kept). Chrome: same link lands on `http://localhost:3000/` |
| 2 | `apps/api/src/modules/resources/uploadPresign.ts`: extension from the allowlisted type, `signableHeaders: content-type` | Test: module missing; the old code took the extension from the filename and left content-type unsigned (audit trace) | Tests pass. Chrome, real API: `x.html` + `image/png` gives key `.png`, `X-Amz-SignedHeaders=content-length;content-type;host` |
| 3 | `apps/mobile/src/lib/localOwner.ts` + `outboxContext.tsx`: queue/caches tied to the owning account, cleared before a different account syncs | Test: module missing | Tests pass (keep / reset / adopt). Not runnable in Chrome; mobile typecheck and lint pass |
| 4 | `/auth/logout` revokes the presented refresh token without CSRF or a live access token | Test: 403 (web) and 401 (mobile). Chrome: CSRF cookie deleted, Log out returned 403, page stayed, refresh returned 200 | Tests pass. Chrome: logout 200, redirect to `/login`, refresh 401 |
| 5 | `authLimiter` keyed by address + email; no limiter on `/auth/refresh` | Test: other email 429, refresh 429. Chrome: after bad logins for a dummy email, demo login 429 and refresh 429 | Tests pass. Chrome: dummy email limited at attempt 11 (429), demo login 200, 12 refreshes all 200 |
| 6 | `User.tokenVersion` (additive migration), `tv` claim, checked in `authMiddleware`, bumped on Google link | Test: module missing; audit trace showed access JWTs survive the link | Tests pass. Local API: token works (200), version bumped, same token 401, fresh login 200 |
| 7 | `packages/shared/src/schemas/document.schema.ts`: docs 128 KB (resources 512 KB), depth 64; preferences 16 KB; max lengths on avatar, tag colour, q, tag | Test: oversized inputs accepted. Chrome: 1.9 MB task description accepted (201) | Tests pass. Chrome: 1.9 MB description 400, normal 5 KB task 201 |

## Test specification

| # | What is guaranteed | Test | Type | Result |
|---|---|---|---|---|
| 1 | Post-login redirect never leaves the site, even with tab/CR/LF | `apps/web/lib/safeRedirect.test.ts` | unit | PASS |
| 2 | Upload keys use the allowed type's extension; presigned PUT signs Content-Type | `apps/api/src/modules/resources/uploadPresign.test.ts` | unit (offline signing) | PASS |
| 3 | A different account resets on-device data; the same account keeps it | `apps/mobile/src/lib/localOwner.test.ts` | unit | PASS |
| 4 | Logout works without CSRF / with an expired bearer token | `apps/api/src/modules/auth/authRoutes.test.ts` | integration (in-process Express, no DB) | PASS |
| 5 | One email's failures do not limit another; refresh is never limited | `apps/api/src/modules/auth/authRoutes.test.ts` | integration | PASS |
| 6 | Tokens carry `tv`; old-version, deleted-user tokens are rejected; pre-versioning tokens count as 0 | `apps/api/src/utils/tokenVersion.test.ts` | unit | PASS |
| 7 | Document size/depth, preferences and string caps | `packages/shared/src/documentLimits.test.ts` | unit | PASS |

Full suite: `tsx --test` over all suites, **335 tests, 335 pass, 0 fail**. `pnpm typecheck` and `pnpm lint` (`--max-warnings 0`) pass in all 4 workspaces.

## Decisions and known gaps

- **Limits (C):** TipTap stores image URLs (no base64), so 128 KB / 512 KB is far above real documents (largest local document: 416 bytes). No per-user row quota: it would add a count query to every create, and registration is closed by default in production.
- **Logout without CSRF:** accepted, because logout can only end the caller's own session and SameSite=Lax already blocks cross-site cookie POSTs.
- **Rate limiting:** a per-email key lets someone lock one account for 15 minutes (standard lockout), instead of everyone behind one proxy address.
- **`tokenVersion`:** adds one primary-key lookup per authenticated request. Existing tokens (no `tv`) stay valid after deploy because the column defaults to 0.
- **Migration:** written by hand (`20261203120000_add_user_token_version`), because `prisma migrate dev` wanted to reset the local DB: `20261201000000_add_task_recurrence` was edited after being applied locally. Production runs `migrate deploy`, which only applies pending migrations.
- **Not verified end to end:** a real Google sign-in triggering the bump (needs the owner's Google account), a real R2 PUT with a mismatched type (would write to the bucket), and the mobile flow on a device (Expo).
