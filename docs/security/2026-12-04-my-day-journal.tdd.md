# TDD evidence: My Day, journal, Logbook

Source: the approved plan in the session (no plan file). Branch `feat/my-day-journal`.

## User journeys
- As a user, I write about my day on My Day without pressing save, and it is there after a reload.
- As a user writing after midnight, my words still belong to "today" until 4 AM.
- As a user, I see which days I wrote (16-week grid) and my current and longest streak.
- As a user, I browse, search, edit and delete past entries in Logbook.
- As a user, I see which areas are busy, steady or light.

## RED -> GREEN
| Stage | Commit | Command | Result |
|---|---|---|---|
| RED | `0aedaa9` | `tsx --test` over the 5 new spec files | all 5 fail: `ERR_MODULE_NOT_FOUND` / `Cannot find module` for the code under test |
| GREEN | `27d43ca` | same 5 files | `tests 45, pass 45, fail 0` |
| Full suite | `3fa93d1` | CLAUDE.md test command (all workspaces) | `tests 418, pass 418, fail 0` |
| Typecheck / lint | `3fa93d1` | `pnpm typecheck`, `pnpm lint` | 4/4 and 4/4 successful, `--max-warnings 0` |

## What the tests guarantee
| # | Guarantee | Test |
|---|---|---|
| 1 | Journal day: 23:59 same day; 00:30 and 03:59 previous day; 04:00 new day; rolls back across month, leap-day and year ends | `apps/web/lib/journalDay.test.ts` |
| 2 | Title "4 Dec 2026"; day-key shifting across month/year ends | `journalDay.test.ts` |
| 3 | Greeting bands 5–11 / 12–16 / 17–20 / 21–4 at every edge | `journalDay.test.ts` |
| 4 | TipTap -> plain text (blocks on lines, hard breaks, marks); word count; empty-doc check; 80-char preview cut on a word | `packages/shared/src/journal.test.ts` |
| 5 | Day param must be a real YYYY-MM-DD (rejects 2026-02-30, 2027-02-29, 2026-1-5…); highlight trimmed and capped at 300; content must be a TipTap doc | `journal.test.ts` |
| 6 | Empty first save writes nothing (untouched day = no row); first real text or a highlight creates the row; clearing an existing entry keeps it with empty text | `apps/api/src/modules/journal/journalWrite.test.ts` |
| 7 | Heatmap: 16 Monday-start columns, today in the last one, future days flagged, empty days undefined, a year-end week | `apps/web/lib/journalHeatmap.test.ts` |
| 8 | Heat levels 0–4 at each word-count boundary | `journalHeatmap.test.ts` |
| 9 | Streak: 0 with no entries, counts from today, stays alive on yesterday, breaks on a gap, longest run ignores order and duplicates | `journalHeatmap.test.ts` |
| 10 | Area load rule (Busy / Light / Steady), busy first, project tasks under the project's area once, done / subtask / archived-project tasks skipped, day 7 counted and day 8 not | `apps/web/lib/areaLoad.test.ts` |

## Gaps (not covered by automated tests)
- The repo has no component, API integration or E2E harness. Not tested automatically: the autosave hook (debounce, flush on blur/unmount/pagehide, retry), the journal service's Prisma queries, and the pages.
- Not checked in the browser yet: the local Docker Postgres would not start (containerd blob I/O error), so the API could not run against the project database.
- Migration `20261205000000_add_journal_entries` was generated offline with `prisma migrate diff` (HEAD schema -> new schema). It has not been applied to a database yet.
