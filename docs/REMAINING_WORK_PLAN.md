# Remaining work

Checked against the code on 2026-12-29. This replaces the November UI/UX audit and the roadmap that used to be in `ARCHITECTURE.md`; both are in git history.

🗄 needs a Prisma schema change · 📦 needs a new dependency. Ask before starting either.

## Reminders and capture

| Item | Today |
|---|---|
| Reminders don't follow a drag | Moving a task in the calendar or timeline, or "Schedule today", changes the date but leaves the reminder on the old day (`TaskMonthCalendar.tsx`, `tasks/page.tsx`). The date picker does move it (`moveReminder`) |
| Reminders with everything closed 🗄📦 | The web needs an open tab; the phone needs to have synced since the reminder was set. Fixing this means push notifications |
| Phone Process sheet details | Date and priority can't be changed in the Process sheet, only on the task afterwards |
| Language in the Inbox page's own box | Plain text only |
| Repeat phrases ("every monday at 9am") | Left as plain text on purpose |

## Web UI

| Item | Where |
|---|---|
| No work-log UI; the API can only append | `POST /tasks/:id/worklogs` |
| Kanban's Done column is cut off at 1440px | fixed `w-72` in `KanbanColumn.tsx` |
| "Active Projects … represented" counts the wrong thing | `TaskMetricStrip.tsx` |
| Areas and projects created without a colour get a black icon on the dark theme | `#000000` default in `area.schema.ts`, `project.schema.ts` |
| Processed inbox items don't link to what they became | `InboxItemCard.tsx` |
| Delete is a solid red button in the main row | area, project and resource pages |
| No "Saving / Saved" status in the resource editor | `ResourceEditor.tsx` (the journal has one) |
| Resources can't be searched or filtered on their page, or archived 🗄 | `resources/page.tsx`, `archive/page.tsx` |
| No "Archived" banner on an archived project or area | detail pages |
| Avatar is a URL only | `settings/page.tsx` |

## Accessibility

- Task card titles that open details are a clickable `<p>`, so they can't be focused (`TaskCardContent.tsx`).
- Drag and drop announces raw ids to screen readers, and has no keyboard sensor.
- Login errors have no `role="alert"`; tabs have no tab semantics.

## Phone app

| Item | Today |
|---|---|
| Views | Lists only: no Kanban, Timeline or full Calendar |
| Notes with formatting | Shown as plain text and edited on the web, so the formatting isn't lost. Project notes are web only |
| Icons | Library icons only; emoji and image icons are shown but can't be picked |
| Needs a connection | Area edits, resource edits, the journal and search. Tasks and projects work offline |
| Predictive back | `predictiveBackGestureEnabled` is off in `app.json`; needs testing on a device first |

## Phone browsers

- Boards and the calendar drag by holding a card. There is no "Move to…" menu for people who can't drag.
- `Modal` has no side gutter or maximum height. Plan: a bottom sheet below `sm`.
- No PWA: no manifest, offline capture or share target.

## Platform

| Item | Today |
|---|---|
| Login throttling | 10 attempts per 15 minutes, counted per server instance. No growing delay |
| Logging | `console`, plus Sentry for crashes. Crashes while Next.js renders on the server are not reported separately |
| Usage numbers | No admin page: user counts come from the database, downloads from the GitHub release |
| Pagination | List endpoints return everything |
| Tags 🗄 | A table for resources, JSON on tasks |
| Search 🗄 | Titles and names only, not note content |
| User timezone 🗄 | Weekly dashboard numbers use the server's time |
| Light theme | Dark only |
| Next.js | On version 15 |

## For the owner to confirm

- Is `ALLOW_REGISTRATION` set the way you want in production? It is closed unless set to `true`.
- Do preview deployments point at a Neon development branch?
