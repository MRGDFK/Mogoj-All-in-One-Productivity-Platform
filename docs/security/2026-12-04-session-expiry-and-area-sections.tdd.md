# TDD evidence: web session expiry (Part A) and area sections (Part B), 2026-12-04

Branch `fix/security-audit-findings`. Runner: Node's test runner via the api workspace's `tsx` (CLAUDE.md command). No coverage tool in the repo yet.

## Part A: sessions expiring in the browser

**Root cause (confirmed):** the refresh cookie is path-scoped to `/api/v1/auth`, so page requests never carry it. After the 15-minute access cookie expired, `apps/web/middleware.ts` saw no session cookie and redirected to `/login` before the client could refresh. Evidence: `curl /tasks` with only the CSRF cookie returned `307 /login`.
Also fixed: refresh TTL default 7 days → 30 (sliding); the CSRF cookie expired after 15 minutes; tabs could race on one rotating refresh token; non-atomic rotation.

| Commit | Evidence |
|---|---|
| RED `3f43c7d` | `refreshPolicy` returned `reject` instead of `race`; `hasSessionCookie` and `refreshSession` missing; CSRF cookie `maxAge` 900000 vs refresh 604800000; failed web refresh cleared no cookies; middleware `307` with only the CSRF cookie |
| GREEN `ca3967b` | 348/348 tests; typecheck and lint pass. Middleware with only the CSRF cookie: `200` |

**Chrome (local, `ACCESS_TOKEN_TTL=1m`):**
- Expired access token in two tabs: silent refresh `200`, both tabs stayed signed in.
- Two concurrent refreshes with one token: `200` + `409`; cookies kept, `/auth/me` `200`.
- After the 15-minute access cookie expired (16 minutes idle), opening `/tasks` loaded the app (`me 401 → refresh 200 → me 200`) instead of `/login`.
- Mobile race: `200` + `401`, so the mobile contract is unchanged.

| Guarantee | Test |
|---|---|
| In-window reuse is a race (no rotation, no family revoke); reuse after the window revokes; expired/unknown rejected | `apps/api/src/modules/auth/refreshPolicy.test.ts` |
| Every auth cookie has a lifetime; CSRF cookie lives as long as the refresh token | `apps/api/src/utils/cookieOptions.test.ts` |
| A failed web refresh clears cookies (no login loop) | `apps/api/src/modules/auth/authRoutes.test.ts` |
| Middleware counts the CSRF cookie as a session hint | `apps/web/lib/routeAccess.test.ts` |
| One refresh in flight, cross-tab lock, one retry on 409, no retry on 401 | `apps/web/lib/refreshSession.test.ts` |

**After deploy:** set `REFRESH_TOKEN_TTL_DAYS` to 30 (or unset it) in production and in your local `apps/api/.env` (currently 7). Users whose refresh token is still valid won't need to log in again, because `/login` tries a silent refresh first.

## Part B: area sections

| Commit | Evidence |
|---|---|
| RED `425c3df` | `./index` had no `OTHER_SECTION_LABEL`; `sectionFilter` and `sectionParam` missing |
| GREEN `73d1747` | 363/363 tests; typecheck (including a direct, uncached mobile run) and lint pass |

**Migration:** `20261204000000_add_area_section` (`ALTER TABLE "areas" ADD COLUMN "section" TEXT;`). Applied locally with `prisma migrate deploy`; production applies it through the existing `migrate:vercel` build step.

**Chrome:**
- With no sections, there are no headers, exactly as before.
- Created "Life" and "Work" through the combobox; it lists existing sections and offers "Create '…'".
- The sidebar groups areas. Collapsing Life persists across a reload (localStorage `mogoj.ui`).
- The Areas page groups both Card and List views, while its stats stay global.
- `/tasks?section=Work` shows only Work tasks, survives a reload, and matching ignores case.
- `/?section=Life` scopes HQ's Today, projects, and the Tasks and Areas tabs. "All sections" restores everything.

| Guarantee | Test |
|---|---|
| Section is trimmed, at most 40 characters, blank becomes null; task and dashboard queries take `section` | `packages/shared/src/areaSections.test.ts` |
| Case-insensitive grouping, order by lowest area order then alphabetical, "Other" last, no headers when nothing is sectioned | same |
| API filter fragment (none without a section, case-insensitive with one) | `apps/api/src/modules/areas/sectionFilter.test.ts` |
| `?section=` set, replaced and removed, with other params kept | `apps/web/lib/sectionParam.test.ts` |

**Untouched:** area pickers, area dashboards, task/project assignment, quick capture, mobile UI. **Not verified:** a production deploy; Vercel's behaviour with the new cookies on `mogoj.app` (verified locally only).
