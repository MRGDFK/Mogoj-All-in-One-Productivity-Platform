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
| 8 | Heat levels 0–4 at each word-count boundary (25 / 75 / 150) | `journalHeatmap.test.ts` |
| 9 | Streak: 0 with no entries, counts from today, stays alive on yesterday, breaks on a gap, longest run ignores order and duplicates | `journalHeatmap.test.ts` |
| 10 | Area load rule (Busy / Light / Steady), busy first, project tasks under the project's area once, done / subtask / archived-project tasks skipped, day 7 counted and day 8 not | `apps/web/lib/areaLoad.test.ts` |

## Gaps (not covered by automated tests)
- The repo has no component, API integration or E2E harness. Not tested automatically: the autosave hook (debounce, flush on blur/unmount/pagehide, retry), the journal service's Prisma queries, and the pages.
- Migration `20261205000000_add_journal_entries` was generated offline with `prisma migrate diff` and applied locally with `prisma migrate deploy` (the only pending one).

## Manual verification (API with curl, UI in Chrome, demo account)
- Empty first save returns `data: null` and creates no row; a real save creates it; clearing keeps the row with 0 words; an impossible date returns 400; a missing CSRF header is rejected; delete works and a second delete returns 404.
- My Day: typed text shows "Saved" with no button and survives a reload; the heatmap shows today ("13 words · Fri, Dec 4") with a 1-day streak.
- Rollover: with `?journalNow=2026-12-05T03:59:50`, the editor went from 4 Dec with text to an empty 5 Dec; the API list still held only 4 Dec (the untouched day made no row).
- Logbook: lists the entry with a count; the sheet saved a highlight and appended text (table updated to 16 words); delete through the confirm dialog left the list empty and it stayed empty (the save on close did not recreate it).
- HQ, Inbox and Tasks render as before. The only console error is a hydration warning from a browser extension's `cz-shortcut-listen` attribute.
- Fixed during this pass: heatmap day labels were one row low; the TipTap placeholder had no CSS (now styled only in the journal editor, so empty Resource pages are unchanged).

## Addendum: read-first Logbook, journal formatting, My Day layout
| Stage | Commit | Command | Result |
|---|---|---|---|
| RED | `test: failing spec for parseJournalDay` | `tsx --test apps/web/lib/journalDay.test.ts` | pass 7, fail 2 (`parseJournalDay is not a function`) |
| GREEN | `feat(web): parseJournalDay…` | same | pass 9, fail 0 |
| Full suite | this commit | CLAUDE.md test command | 418 pass, 0 fail. The 2 per-file `layoutGuards` checks for the deleted `JournalEntrySheet.tsx` are gone with it (420 at the previous commit). The popup uses `Modal`, which always renders a title and a close button. |

Checked in Chrome (demo account):
- My Day: journal next to a Streak/Activity tabbed panel, area load below; the toolbar's bold, italic and bullet list work and save.
- Logbook popup: read-only (`contenteditable=false`, no toolbar), highlight shown bold in its own box, `<strong>`/`<em>`/`<ul>` formatting preserved; Edit shows the editor, toolbar and prefilled highlight; Done returns to reading with the saved text.
- Full screen `/logbook/2026-12-04` reads and edits; `/logbook/2026-02-30` shows "No such day".
- The Resources sheet editor (framed panel, toolbar) looks the same as before.

## Addendum: weather- and time-aware greeting card
| Stage | Commit | Command | Result |
|---|---|---|---|
| RED | `test: failing specs for weather…` | `tsx --test apps/web/lib/weather.test.ts` | `Cannot find module './weather'` |
| GREEN | `feat(web): weather scene/label…` | same | pass 34, fail 0. An unused `isStale` helper and its test were removed afterwards; TanStack Query's 30-minute cache covers stale weather. |
| Full suite | this commit | CLAUDE.md test command | all pass (see commit message) |

Guarantees: every WMO code group maps to a scene (unknown → cloudy); labels name intensities and say Sunny by day, Clear at night; day phase boundaries at 4/5, 7/8, 16/17, 19/20; temperatures round to whole °C with no "-0°C"; coordinates round to 2 decimals; the dev preview switch accepts only known scenes and hours 0–23.

Checked in Chrome with `?weather=…&hour=…`: clear at 10 AM (sun in the corner, clock readable, "Good morning"), rain, storm, snow, clear night (moon left of the clock). The quote stays clear in every scene. Without the preview, location permission is `prompt`: nothing prompts on load and "Show local weather" is offered. The Open-Meteo response shape was checked with sample coordinates (central London) using the same request the app makes.

Not checked: the live path after granting location (the browser's prompt is the user's to answer), mobile width, and reduce-motion (implemented with a `prefers-reduced-motion` rule).
