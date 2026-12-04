# TDD evidence: single date picker and rang reminders (2026-12-04)

**Source plan:** the inline `/ecc:plan` in this session, approved with "proceed with your recommendation" (no Time row, no Duration tab; a rang reminder clears on done / snooze / dismiss). No schema or API change.

## User journeys
1. As a user, I set a task's date, reminder and repeat from one field that opens a calendar, with today clearly marked.
2. As a user, after a reminder fires, I can see that task highlighted and act on it (Done / Snooze 1h / Dismiss) when I open the app.

## Root cause (journey 2)
`reminderLabel()` (mobile) returned `null` once `remindAt <= now`, so the bell marker vanished at the moment the reminder fired; web rows never showed `remindAt` at all.

## Checkpoints
| Commit | Stage | Evidence |
|---|---|---|
| `fa6b911` | RED | `tsx --test monthGrid.test.ts reminders.test.ts`: missing exports `reminderAt` / `reminderState` / `reminderPreset` / `moveReminder` (then named `shiftReminder`), missing `./monthGrid` |
| `1b2c89b`, `aebece9` | GREEN | the same run: 17/17; all shared tests 53/53; rename to `moveReminder` after it clashed with `recurrence.shiftReminder` |
| `4fdf36e` | web UI | web typecheck and lint pass |
| `120a73d` | mobile RED→GREEN + UI | `deadline.test.ts`: `rangLabel is not a function` → 8/8; full run 371/371; `pnpm typecheck` and `pnpm lint` pass |

## Test specification
| # | Guaranteed | Test | Result |
|---|---|---|---|
| 1 | Reminder is `upcoming` before its time, `rang` at/after it, nothing when done or unset | `packages/shared/src/reminders.test.ts: reminderState` | PASS |
| 2 | Presets give local times: on the day / a day early (incl. across year end) | `reminders.test.ts: reminderAt` | PASS |
| 3 | A stored reminder is recognised as onDay / dayBefore / custom / none | `reminders.test.ts: reminderPreset` | PASS |
| 4 | Moving the due day keeps the reminder's local offset; null inputs leave it unchanged | `reminders.test.ts: moveReminder` | PASS |
| 5 | Picker grid is Sunday-first, whole weeks, correct padding, month wrap | `packages/shared/src/monthGrid.test.ts` | PASS |
| 6 | Row chip text for a fired reminder: today / yesterday / older; null when not yet or none | `apps/mobile/src/lib/deadline.test.ts: rangLabel` | PASS |
| 7 | New SelectTriggers stay named for screen readers | `apps/web/lib/layoutGuards.test.ts` | PASS |

## Known gaps
- **No browser or device check yet.** Local Postgres is down (Docker reports `input/output error` on its own files), so the API couldn't start. Still to do: web picker hover/blur-off, the HQ Reminders section, and on Android, fire a reminder 2 min ahead → the card turns rang, Home shows it, Snooze/Dismiss work.
- No component tests (the repo has none). UI behaviour is covered only by the pure helpers above.
- The mobile create sheet sets the date only; reminder and repeat are set after creating, in the task sheet.
- The web month calendar (`lib/calendarGrid.ts`) is still Monday-first; only the pickers are Sunday-first, to match the reference.
