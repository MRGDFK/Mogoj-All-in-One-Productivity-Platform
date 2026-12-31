# Mogoj — Architecture

> Status: describes the codebase as of 2026-12-29. Open work is tracked in `docs/REMAINING_WORK_PLAN.md`.
> Audience: anyone changing Mogoj, including future you. For setup commands see `README.md`; for agent rules see `CLAUDE.md`.

## 1. What Mogoj is

Mogoj is a single-user personal productivity app built on Tiago Forte's **PARA** method — **P**rojects, **A**reas, **R**esources, **A**rchive — with a GTD-style **Inbox** in front of it.

The core loop:

1. **Capture** anything into the Inbox without deciding where it belongs.
2. **Process** each inbox item into a Task, Project or Resource (or discard it).
3. **Execute** from Kanban boards, lists and the HQ dashboard.
4. **Archive** finished areas and projects so active views stay small.

Everything is scoped to the signed-in user. There is no sharing or collaboration.

## 2. System overview

```mermaid
flowchart LR
  subgraph Browser
    Web["Next.js 15 app (apps/web)<br/>React 19 · TanStack Query · Zustand · dnd-kit · TipTap · motion"]
  end
  subgraph Server
    API["Express API (apps/api)<br/>ESM · Zod validation · Prisma"]
  end
  DB[(PostgreSQL 16)]
  R2[(Cloudflare R2<br/>file uploads)]
  Phone["Android app (apps/mobile)<br/>Expo · offline outbox · local notifications"]
  Shared["@mogoj/shared<br/>Zod schemas + TS types"]

  Web -- "HTTPS JSON /api/v1<br/>httpOnly JWT cookies + CSRF header" --> API
  Phone -- "HTTPS JSON /api/v1<br/>Bearer tokens" --> API
  API -- Prisma --> DB
  Web -- "PUT file to presigned URL" --> R2
  API -- "presign (S3 API)" --> R2
  Shared -. imported from source .-> Web
  Shared -. imported from source .-> API
  Shared -. imported from source .-> Phone
```

| Piece | Tech | Notes |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | `pnpm dev` / `make dev` runs web + api together |
| Web | Next.js 15 App Router (webpack), React 19, Tailwind v4 | Client-rendered app shell; data via TanStack Query |
| API | Express (ESM), Prisma 6, Zod | Thin controllers, services own queries |
| Mobile | Expo SDK 58, Expo Router | Android first; Bearer auth, offline outbox, widgets |
| Contract | `packages/shared` | Zod schemas + enums + types, plus pure logic used on more than one platform (reminders, recurrence, Quick Capture language), consumed from source (no build step) |
| Database | PostgreSQL 16 (Docker, host port **5433**) | Port 5433 avoids clashing with a local Homebrew Postgres on 5432 |
| Files | Cloudflare R2 (S3-compatible) | Only used for resource uploads |
| Deploy target | Two Vercel projects (web, api) + Neon Postgres | The web app proxies `/api/v1`, so cookies are first-party. See `docs/DEPLOYMENT.md` |

## 3. Repository layout

```
apps/
  api/
    prisma/schema.prisma        # data model + migrations
    src/
      app.ts                    # helmet, cors, json, cookies, /api/v1, error handling
      routes/index.ts           # mounts /api/v1/<domain>
      middlewares/              # auth, csrf, validate, error, notFound
      modules/<domain>/         # {routes,controller,service}.ts per domain
      utils/                    # ApiError, sendSuccess, asyncHandler, tokens, cookie options
  web/
    app/(auth)/                 # login, register
    app/(marketing), (legal)/   # welcome page; privacy, terms
    app/(app)/                  # authenticated shell: HQ, my-day, logbook, inbox, tasks, projects, areas, resources, archive, settings
    app/(app)/template.tsx      # page-transition wrapper (fade + rise)
    components/<domain>/        # feature components
    components/landing/         # welcome page demos (thought sorter, capture on the real parser, four task views); coloured like the logo: one thing lit blue, the rest graphite
    components/shared/          # primitives: Button, Modal, Sheet, Select, Badge, EditableTitle, …
    hooks/use<Domain>.ts        # one TanStack Query hook file per domain
    lib/                        # api client, utils, colors, entityName, priorityBreath, tiptap, deadline,
                                #   shortcut, calendarGrid, timeline, kanbanColors, areaMetrics, quickAddTarget (pure logic + tests)
    store/useUIStore.ts         # ephemeral UI state (Zustand)
  mobile/                       # Expo SDK 58 app (Expo Router), Android first
    src/app/                    # routes: login, (tabs)/{home,inbox,tasks,projects}, my-day, areas, resources, archive, search, settings, capture
    src/lib/                    # apiClient, session (SecureStore), outbox (offline queue: capture/process/task edits, tested),
                                #   capture, deadline, projects, cache, theme (web glass recipes + --ease-soft/--dur-* motion)
    src/components/             # ui (glass Card/PressableCard touch spotlight/Chip/Button/Screen), Sheet (spring + drag-to-close),
                                #   TabBar, QuickCapture, ProcessSheet, TaskSheet, TaskItem
packages/
  shared/src/{schemas,types,constants} + reminders, recurrence, capture (Quick Capture language), journal, areaSections
docs/ARCHITECTURE.md            # this file
Makefile                        # `make dev`: start Postgres, stream web + api logs
```

## 4. Domain model

```mermaid
erDiagram
  User ||--o{ Area : owns
  User ||--o{ InboxItem : captures
  Area ||--o{ Project : "contains (delete restricted)"
  Area ||--o{ Task : "direct tasks"
  Project ||--o{ Task : contains
  Task ||--o{ Task : "subtasks (1 level)"
  Task ||--o{ WorkLog : logs
  Resource }o--o{ Project : "linked to"
  Resource }o--o{ Area : "linked to"
  Resource }o--o{ Task : "linked to"
  Resource }o--o{ Tag : tagged
  Note }o--|| Project : "on (optional)"
  Note }o--|| Area : "on (optional)"
  Note }o--|| Resource : "on (optional)"
  InboxItem }o--o| Area : "captured for"
  InboxItem }o--o| Project : "captured for"
  InboxItem |o--o| Task : "promoted to"
  InboxItem |o--o| Project : "promoted to"
  InboxItem |o--o| Resource : "promoted to"
  User ||--o{ ActivityLog : generates
  User ||--o{ JournalEntry : writes
  User ||--o{ AuthAccount : "signs in with"
  User ||--o{ RefreshToken : sessions
```

| Entity | Key fields | Rules |
|---|---|---|
| **Area** | name (≤100), color, icon, section (optional group such as "Work"), status `active·archived`, order | A long-running responsibility. Cannot be deleted while it has projects (`onDelete: Restrict`). |
| **Project** | name (≤150), areaId, status `active·on_hold·completed·archived`, priority, start/end dates, color, icon | Always belongs to an area. List responses add `totalTasks` / `completedTasks`. |
| **Task** | title, status `todo·in_progress·in_review·done`, priority `low·medium·high·critical`, dueDate, startDate, remindAt, recurrence (JSON rule), tags (JSON), order | Belongs to a project, directly to an area, or to neither (a quick task). With a project, its area is always the project's. Subtasks nest **one level** only. |
| **WorkLog** | taskId, body | Append-only progress notes on a task. |
| **Resource** | title, type `note·pdf·link·image`, status `open·closed`, content (TipTap JSON), url, icon | Many-to-many with projects, areas, tasks and tags. |
| **Note** | title, content (TipTap JSON) | Optionally attached to a project, area or resource. |
| **InboxItem** | title, body, type `task·project·note·idea`, status `captured·processed`, attachments; optional areaId, projectId, priority, dueDate, remindAt, recurrence in the same format as Task | The optional details come from Quick Capture and carry over when the item becomes a task. Records what it was promoted into. |
| **JournalEntry** | day (`YYYY-MM-DD`), highlight, content (TipTap JSON) | One per user and day; the client decides which day it is. |
| **ActivityLog** | entityType, entityId, action `created·updated·deleted·archived·moved·completed·promoted` | Written by services on mutations; feeds the activity feed and the dashboard chart. |
| **Tag** | name, color | Used by resources. (Tasks store tags as an embedded JSON array — see §10.) |

`order` is a `Float` everywhere so items can be reordered by inserting between neighbours without renumbering.

## 5. Features

### Capture & process (Inbox)
- **Quick Capture** (`QuickCaptureDialog`, mounted in `AppShell`): opened from any page by a user-defined shortcut (default ⌘⇧K, stored in `preferences.quickCaptureShortcut`; ⌘K is reserved) or a + menu. It always saves to the Inbox. On desktop it is a textarea: the first line is the title, the rest the body; ⌘↵ saves, ⇧⌘↵ saves and stays open. Phones get a compact card docked at the top.
- **Quick Capture language**: dates, times, `!priority`, `@project` and `#area` typed in the title are highlighted and become details. See §6.5.
- The Inbox page has its own plain capture line, then the items as rows; Process is on every row and Delete shows on hover. The unprocessed count shows in the sidebar and on HQ.
- **Process modal**: turns an item into a Task, Project or Resource, or discards it. It is prefilled with everything captured.

### HQ dashboard (`/`)
- Header: today's date, a summary sentence whose parts link to the pre-filtered Tasks page and the Inbox (`SummaryLine`), area-section filter and a Quick capture button showing the current shortcut.
- Reminders that rang and weren't dealt with (`RangReminders`: done, snooze an hour, dismiss).
- **Project Activity** chart (`ThroughputChart.tsx`, exports `ProjectActivityCard`): smooth created vs completed curves (recharts), legend, hover tooltip that snaps to the nearest bucket, and a `2W · 8W · 6M · All` range toggle. Data comes from `GET /dashboard/throughput` (computed from `ActivityLog`, helpers in `modules/dashboard/throughput.ts`). Animation is off under `prefers-reduced-motion`.
- Today list, a workspace card with Tasks / Projects / Resources / Areas tabs, active projects, and recent activity.
- **Calendar widget** (`HQCalendarWidget`): mini month grid with a dot under each date that has tasks due (rose when overdue or critical), a selected-day preview of up to 3 tasks, and **Expand** into the full month calendar (`TaskCalendarModal`).

### My Day and Logbook (`/my-day`, `/logbook`)
- My Day: greeting with clock and weather (Open-Meteo), today's tasks, active projects, and today's journal with autosave.
- Logbook: past entries by day, with a streak heatmap. `PUT /journal/day/:day` upserts one entry per day.

### Reminders and repeats
- One date field everywhere (`DatePickerPopover`): day, reminder (on the day, a day early, or any custom time) and repeat. Its value is `{ dueDate, remindAt, recurrence }`; `remindAt` is an exact instant.
- `planReminders` (shared) decides what to show: a morning digest, one reminder per task on its due day, and every exact reminder. The first two follow the notification settings; exact reminders always fire.
- **Delivery is on the device; the server sends nothing.** Web: `WebReminders` runs timers while a tab is open, and shares shown ids through localStorage so several tabs don't repeat one. Phone: local notifications are rescheduled whenever tasks, inbox or settings sync, and then fire with the app closed. A phone capture's own reminder is scheduled at once (`remindOfCapture`), offline and from the floating box too; the next sync replaces it.
- Unprocessed inbox items take part through `inboxReminders`. Once processed, the reminder belongs to the task.
- Completing a repeating task creates the next one with its reminder shifted (`spawnNextOccurrence`). The date picker moves a reminder along with the day, and so do calendar drags, timeline drags and "Schedule today" (`lib/reschedule.ts`).

### Tasks (`/tasks`)
- Five always-mounted views: **Kanban**, list, cards, **Timeline** and **Calendar** (switching never unmounts — see `AnimatedViewSwitch`, which takes N panels and marks inactive ones `inert`). Items with `data-morph={id}` in two views travel from one place to the other through the View Transitions API (`lib/viewMorph.ts`, "View morph" in `globals.css`); an item only one view shows shrinks away or grows in, and without browser support the panels slide.
- Filters (also set from HQ links via `?dueDate=` / `?status=`), sort, quick add per column with an explicit destination, subtasks, due-date badges (Today / Tomorrow / N days late). A work-log API exists (`POST /tasks/:id/worklogs`) but no UI yet.
- Task detail opens as a cross-page slide-over via `useUIStore.openTaskDetail(id)`; `/tasks?taskId=` deep-links to it.
- **Calendar view** (`TaskMonthCalendar`, shared with the HQ modal): Monday-start 6-week grid, filter pills (All, areas, Overdue), per-day hover "+" to add a task due that day, task chips with an inline checkbox and project/area tag, click a chip to open the task, drag a chip to another day to reschedule (noon-UTC due date, optimistic).
- **Timeline view** (`TimelineView`, shared with Projects): grouped by project, bars from start date (or due date − 2 days) to due date, overdue bars rose, done bars green.

### Timeline (shared component)
- `components/shared/TimelineView.tsx` with date math in `lib/timeline.ts`. Toolbar: period title, "No date (N)" popover (each undated item gets "Schedule today"), Week / Month / Quarter zoom, `‹ Today ›`.
- Split pane: sticky 220px name column with collapsible groups, and a scrollable day grid with weekend shading and a **Today** line. Bars drag to move and have a right-edge handle to resize (custom pointer handling, 4px threshold so a plain click opens the sheet). Off-screen items get jump buttons. Rescheduling writes `startDate` / `dueDate` (tasks) or `startDate` / `endDate` (projects) optimistically.

### Projects (`/projects`, `/projects/:id`)
- Summary sentence, Kanban by project status, list, card and **Timeline** views (grouped by area; project bars show a progress fill).
- Cards show progress and the next two open tasks, which can be ticked in place.
- Project page: inline-editable name, icon + color picker, status, priority, dates, its own task board, notes and linked resources.

### Areas (`/areas`, `/areas/:id`)
- Area grid; area dashboard with its projects, direct tasks and resources; inline-editable name.

### Resources (`/resources`, `/resources/:id`)
- Rich-text editor (TipTap) with text colors and highlights tuned for dark mode.
- Links, PDFs and images; file uploads go **browser → R2** via a presigned URL from `POST /resources/upload-url`.
- Tags, linked notes, links to projects / areas / tasks.

### Archive (`/archive`)
- Archived areas and projects, kept out of active views.

### Cross-cutting
- **⌘K command palette**: jump to any page or search tasks, projects, areas and resources. Task results open the detail drawer.
- **Kanban priority strip**: every card carries a colored strip above it (Low / Medium / High priority / Critical).
- **Critical "breathing"**: critical tags breathe everywhere they appear (strip, labels, priority dropdowns): their red tint deepens and text brightens while a red glow swells around them, on one 2.4s timeline. They stop once done/completed/archived. Rule: `lib/priorityBreath.ts`; styles: `.breathe-critical` in `app/globals.css`.
- **Icon picker**: Lucide icons, emoji or uploaded image; 24 dark-safe colors plus a custom color.
- **Failure feedback**: optimistic Kanban moves revert and show an error toast when the API rejects them.
- Settings: profile, notifications, welcome tour, and the quick-capture shortcut recorder (rejects the reserved ⌘K, with Reset).
- **Kanban column colors**: any column can be recolored; stored in `preferences.kanbanColors`.

## 6. How it operates

### 6.1 Request lifecycle (API)

```mermaid
sequenceDiagram
  participant W as Web (axios)
  participant A as app.ts
  participant R as /api/v1/<domain> router
  participant M as auth → csrf → validate
  participant C as controller (asyncHandler)
  participant S as service (Prisma)
  W->>A: request + cookies (+ X-CSRF-Token on mutations)
  A->>A: helmet · cors(WEB_ORIGIN, credentials) · cookieParser · rate limit (per user when signed in, else per address) · json 2mb
  A->>R: route match
  R->>M: authMiddleware (all) · csrfMiddleware (mutations) · validate(params/query/body via @mogoj/shared)
  M->>C: typed input
  C->>S: call service with userId
  S-->>C: data or throw ApiError
  C-->>W: { success, message, data } envelope
  Note over A: errorMiddleware converts ApiError/Zod/unknown errors to the same envelope
```

Every service query filters by `userId`, which is the tenancy boundary.

**Crashes.** `errorMiddleware` awaits `reportError` before replying to a 500, because Vercel may pause the function afterwards. The SDK is loaded on the first crash, not at startup. Web (`instrumentation-client.ts`, `ErrorScreen`) and phone (`lib/errorReporting.ts`, `CrashScreen`) report too; all three clean reports with `cleanErrorReport` (shared). No DSN means no reports.

### 6.2 Authentication

- **Access token**: short-lived JWT in an httpOnly cookie.
- **Refresh token**: rotated on every refresh; stored server-side **hashed** (`RefreshToken.tokenHash`) with `expiresAt` / `revokedAt`.
- **Emailed links** (`utils/emailToken.ts`): signed tokens, nothing stored. The key covers the state the link depends on, so a reset link (30 minutes) dies once the password changes, and a confirmation link (7 days) once the email does. The token sits after `#`, out of server logs. A reset signs out every device. Sent through Resend with plain `fetch` (`utils/sendEmail.ts`).
- **Unconfirmed email** (`emailVerifiedAt` is null) shows a banner and locks nothing.
- **Deleting an account** needs the typed email, removes the rows by cascade and the uploaded files from R2 (`auth/userFiles.ts`).
- **CSRF**: double-submit cookie `mogoj_csrf_token`; the web client echoes it as `X-CSRF-Token` on mutating requests.
- **New passwords** (sign-up, reset) need 8+ characters with a capital, a small and a special character: `newPasswordSchema` in `packages/shared/src/password.ts`, enforced by the API and ticked off live on the web (`components/auth/NewPasswordFields.tsx`), where the password is typed twice (the second copy is never sent). The strength bar there (`passwordStrength`) is only advice and never blocks a password. Login does not check the rules, so older passwords, including the seeded demo one, keep working.
- **Silent refresh**: `apps/web/lib/api.ts` catches a 401, calls `/auth/refresh` once (concurrent 401s share one refresh promise), then retries the original request.
- **Production**: the web app proxies `/api/v1`, so cookies are first-party: `SameSite=Lax; Secure`.
- **Lost refresh responses and races**: each refresh token rotates into a token derived from it (`successorToken`, HMAC with `JWT_REFRESH_SECRET`), so a client that never received the response, or two clients racing (app and widget, two tabs), get the same replacement again. Once the replacement has itself been rotated, presenting the old token is treated as theft and revokes all the user's sessions (`auth/refreshPolicy.ts`). Trade-off: a stolen old token works until its replacement is used.
- **Signed out vs unreachable**: clients end a session only on a 401 from the refresh. Offline, timeouts (20 s) and 5xx keep it: web shows "Can't reach Mogoj" with Retry (`(app)/layout.tsx`).
- **Mobile start**: `lib/restoreSession.ts` opens from the saved profile and lists, then confirms with `/auth/me`. Because that profile can be old, `savePreferences` merges into a fresh server copy.
- **Signup opening**: `auth/signupGate.ts` decides for email and Google sign-ups alike from `ALLOW_REGISTRATION` and `REGISTRATION_OPENS_AT` (rules in `packages/shared/src/signup.ts`). `/register` asks `GET /auth/signup-status` once and again at the opening, and shows `SignupClosed` until then. The phone opens the web page to sign up, and shows the API's message when Google sign-up is refused.
- **Google Sign-In**: web (Google Identity Services button) and mobile (`@react-native-google-signin/google-signin`) send a Google ID token to `POST /auth/google`, which verifies it against `GOOGLE_CLIENT_IDS` and issues our own tokens. Identity is the Google `sub`, stored in `AuthAccount`. First sign-in with an email that already has an account links it, drops that account's password and revokes its sessions (registration never verified the email). New accounts follow the signup opening above. Rules in `auth/googlePolicy.ts`.

### 6.3 Web data layer

- Server state lives **only** in TanStack Query. One hook file per domain (`useTasks`, `useProjects`, …).
- Mutations invalidate by domain key prefix; task mutations also invalidate `["projects"]` because project views embed task counts.
- Zustand (`useUIStore`) holds only ephemeral UI state: which detail drawer is open, the inbox process modal.
- The shared package is the contract: change a shape in `packages/shared` first, then the API service, then the hooks/components.

### 6.4 Kanban (generic board)

```mermaid
flowchart LR
  Page["tasks / projects page"] -- "items, statuses, visuals,<br/>getStatus, getPriority, withStatus, onMove" --> Board[KanbanBoard]
  Board --> State[useBoardState<br/>columns + drag state]
  Board --> Col[KanbanColumn ×N<br/>glass panel, hue bar, count]
  Col --> Card[KanbanCard<br/>priority strip + content]
  Board -- "createPortal(document.body)" --> Overlay[DragOverlay<br/>lifted ghost card]
  State -- "optimistic move; onMove(vars, revert)" --> Page
```

- The board is generic over the item type; tasks and projects reuse it with different `statuses` / `visuals` (`kanbanColumns.ts`).
- Moves are **optimistic**: the UI updates immediately and `onMove` gets a `revert` callback if the API call fails.
- The `DragOverlay` is portaled to `<body>` because glass panels use `backdrop-filter` (and the page transition uses `transform`), either of which would otherwise offset the fixed-position drag ghost.

### 6.5 Quick Capture and inbox processing

**Reading the text.** `parseCapture` (`packages/shared/src/capture.ts`) is a pure function: text, now, picked entities and dismissed ranges in; tokens with positions, a clean title, a local day and a local time out. The rules are in `capture.test.ts`. `captureDateValue` turns the result into the date picker's value.

**One shared state.** `packages/shared/src/captureDraft.ts` holds the text, the picked projects and areas (by id, so names can contain spaces), the ranges the user turned back into plain text, and the date set in the picker. Typed text wins over the stored date, and changing a control removes the matching text, so the latest change always counts. `components/capture/CaptureField.tsx` draws the highlights on a mirror layer behind a real `<input>` or `<textarea>`: anything that affects text layout must go in `textClassName`, or the two layers drift apart. The phone uses the same state through `apps/mobile/src/components/CaptureText.tsx` in all three of its capture boxes. There the highlights are styled `<Text>` children of the `TextInput`, so the text is never passed as `value`.

**On the phone** one card (`CaptureComposer` in `components/QuickCapture.tsx`) has two placements: the `/capture` route, a transparent modal that sits on the keyboard, and the floating box at the top of the screen. The app draws edge to edge, so Android doesn't resize it for the keyboard; `app/capture.tsx` measures the overlap from the `Keyboard` events. Text left unsaved is kept in memory until it is saved or the user signs out (`lib/unsentCapture.ts`).

**Phone screens.** The tabs are HQ, Inbox, Tasks and Projects; the rest open from the side panel (`lib/nav.ts`). `components/Actions.tsx` is the one place that ticks, moves, edits and deletes, with the undo message, so every list behaves the same. Its writes go through `lib/outbox.ts`: creates, edits and deletes queue on the device and are replayed in order, and rows made offline are matched to their server id once it is known. Lists read through `lib/useData.ts`, which lays the queue over the last synced data.

**Creating.** `POST /inbox` checks that the area and project belong to the user and that the project is in the area; a project alone sets its area. A repeated `clientId` returns the first item.

**Processing.** `processInboxItem` creates the Task / Project / Resource, sets `status: processed`, `processedAt` and the matching `promotedTo*Id` in one transaction, and logs a `promoted` activity. Retrying with the same target returns the existing result; another target is a 409. For tasks, `carryOver.ts` decides each detail: a value that was sent wins, `null` clears it, and one that was left out keeps what was captured, so older clients carry everything over without knowing about it.

### 6.6 Dashboard aggregation

`GET /dashboard` runs its queries in parallel: tasks due today or earlier (not done), `upcomingTasks` (due in the next 3 days, up to 5), active projects with task counts and area icon, recent resources, recent activity, unprocessed inbox count and active project count.

`GET /dashboard/throughput?range=2w|8w|6m|all` (default `8w`) returns `{ unit: "week" | "month", points: [{ periodStart, created, completed }] }` from `ActivityLog`. `periodStarts` / `bucketByPeriod` in `modules/dashboard/throughput.ts` are pure and unit-tested: weeks start on Monday, `6m` is six calendar months, `all` starts at the first activity (min 2, max 24 months); bucketing uses server local time. The web caches it under `["throughput", range]`, deliberately not under `["dashboard"]` (the optimistic task writers assume that key holds the HQ shape) and task mutations invalidate it.

The calendar and timeline don't use `/dashboard`: they read `GET /tasks` with `dueAfter` / `dueBefore`. Due dates are calendar days stored as noon UTC and read by UTC day (`lib/deadline.ts`, `lib/calendarGrid.ts`); "today" is the viewer's local day.

### 6.7 Search

`GET /search?q=` runs a case-insensitive substring match (`ILIKE`) on task titles and project / area / resource names, capped per type. The ⌘K palette shows results grouped by type.

### 6.8 File uploads

The browser asks the API for a presigned `PUT` URL (`POST /resources/upload-url`), uploads the file directly to R2, then saves the resulting public URL on the resource. File bytes never pass through the API.

## 7. Frontend architecture

### 7.1 Shell and routing
- Route groups: `(auth)` for login/register, `(app)` for the authenticated shell (`AppShell`: flush sidebar, scrolling main; no app header). The sidebar collapses to icons (⌘\, remembered on the device).
- `(app)/template.tsx` re-mounts per navigation and plays one short fade.
- Cross-page detail views (task, project, resource) are slide-overs driven by the UI store, not routes.

### 7.2 Design system ("frosted graphite", dark only)
- Tokens in `app/globals.css`: neutral graphite surfaces, three text roles, one accent (`--brand #7c9cff`), priority hues `--prio-*`.
- Two blurred surfaces only: `glass` (chrome, page panels) and `glass-overlay` (modals, sheets, menus, toasts). Repeated cards use translucent `bg-card` **without** blur for performance.
- Spacing on a true 4px grid (`--spacing: 4px`); root font size 16px.
- Type: Geist + Geist Mono via `next/font`. Scale 13 / 14 / 15 / 17px and up on desktop; below 1024px `text-sm`, `text-base` and `text-lg` step up to 15 / 16 / 18px for touch (the `--fs-*` variables). 13px (`text-xs`) is the smallest size on the web, 12px on the phone.
- Density: list rows are 40px on desktop with a hairline between them (`row-lines`), header controls 36px (44px below 1024px), panels `rounded-xl p-4`. Lists of anything (tasks, projects, areas, resources, inbox, logbook) are `list-row spotlight` rows in one `glass` panel, titled by `Section`; the page's counts are a `SummaryLine` under the title.
- Logo mark: four PARA quadrants with Projects lit (`components/layout/MogojMark.tsx`).

### 7.3 Motion
- One curve (`--ease-soft`) and three durations (`--dur-fast/base/slow`); `prefers-reduced-motion` disables animation globally.
- `motion` library for things CSS can't do: sliding nav pill (`layoutId`), page transition, list exit animations, number tweens.
- Kanban drag: lift, no-overshoot drop, column highlight in its own hue.
- Signed-out screens (`components/auth/AuthStage.tsx`): the mark sits behind the panel in four loose pieces that lean and light up towards the pointer or focused field, and close into the whole mark as the form passes its schema (`useStageProgress`). Login and sign-up buttons are magnetic (`components/auth/Magnetic.tsx`). The phone's login has the same scene (`AuthBackdrop.tsx`, `<Button magnetic>`), following the finger. The maths is shared (`packages/shared/src/authMotion.ts`); reduced motion keeps the light and drops the movement.

## 8. API reference

All routes are under `/api/v1`, require auth except `register` / `signup-status` / `login` / `google` / `refresh` / `forgot-password` / `reset-password` / `verify-email`, and return `{ success, message, data }`.

| Domain | Endpoints |
|---|---|
| auth | `GET /signup-status` · `POST /register` · `POST /login` · `POST /google` · `POST /logout` · `POST /refresh` · `GET /me` · `PATCH /profile` · `POST /forgot-password` · `POST /reset-password` · `POST /verify-email` · `POST /resend-verification` · `DELETE /account` |
| areas | `GET /` · `POST /` · `GET /:id` · `GET /:id/dashboard` · `PATCH /:id` · `DELETE /:id` |
| projects | `GET /` · `POST /` · `GET /:id` · `GET /:id/kanban` · `PATCH /:id` · `DELETE /:id` |
| tasks | `GET /` (optional `updatedSince`) · `POST /` · `GET /:id` · `PATCH /:id` (optional `ifUpdatedAt`: 409 if the task changed since that version; `dueDate`/`startDate: null` clears) · `DELETE /:id` · `GET /:id/subtasks` · `POST /:id/subtasks` · `POST /:id/worklogs` |
| resources | `GET /` · `POST /` · `POST /upload-url` · `GET /:id` · `PATCH /:id` · `DELETE /:id` |
| notes | `GET /` · `POST /` · `GET /:id` · `PATCH /:id` · `DELETE /:id` |
| journal | `GET /` · `GET /day/:day` · `PUT /day/:day` · `DELETE /:id` |
| inbox | `GET /` · `POST /` (optional `areaId`, `projectId`, `priority`, `dueDate`, `remindAt`, `recurrence`) · `PATCH /:id` · `DELETE /:id` · `POST /:id/process` |
| dashboard | `GET /` · `GET /throughput?range=2w\|8w\|6m\|all` |
| search | `GET /?q=` |

## 9. Configuration, running and verification

**Environment**
- `apps/api/.env`: `DATABASE_URL` (port 5433), `PORT=4000`, `NODE_ENV`, `WEB_ORIGIN=http://localhost:3000`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `CSRF_SECRET`, `DIRECT_URL` (used by Prisma migrations; same as `DATABASE_URL` locally, and commands fail when it is blank), and optionally `ALLOW_REGISTRATION`, `REGISTRATION_OPENS_AT`, `GOOGLE_CLIENT_IDS` and five `R2_*` values (validated at startup by `src/config/env.ts`).
- `apps/web/.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`.
- `apps/mobile/.env.local` (optional): `EXPO_PUBLIC_API_URL=http://<Mac LAN IP>:4000/api/v1`. Unset means production.

**Running**
- `make dev`: starts Postgres in Docker (detached), then streams web (:3000) and api (:4000) logs together. Ctrl+C stops both apps; Postgres keeps running.
- First run: `pnpm db:migrate`, optionally `pnpm db:seed` (demo login `demo@mogoj.app` / `password123`).
- Mobile: `pnpm --filter @mogoj/mobile start`, then scan the QR code with Expo Go (phone on the same Wi-Fi as the Mac). The app has no `dev` script on purpose, so `make dev` / `pnpm dev` never start Expo.
- Mobile monorepo pins: `@types/react` in `apps/mobile` matches web's 19.2.x (excluded from `expo install` checks) and the root `pnpm.overrides` keeps `eslint-config-expo` on `eslint-plugin-react-hooks` 5.2.0. Both stop pnpm hoisting from swapping web's implicitly hoisted copies (`@dnd-kit` types, web's `FlatCompat` plugins) for the Expo versions.

**Verification**
- `pnpm typecheck` and `pnpm lint` (zero warnings allowed) across all workspaces.
- `pnpm test`: unit tests on Node's built-in runner, next to the logic they cover. Web lib files under test use relative imports because `@/` doesn't resolve under Node.
- `pnpm test:integration`: the API against real Postgres (`mogoj_test`, never the dev database), including a check that no route shows one user another's data. A new `/:id` route must be added there or it fails.
- `pnpm test:e2e`: builds web, then runs Playwright (`e2e/`) on ports 3100 and 4100. First time: `pnpm --filter @mogoj/e2e exec playwright install chromium`.
- CI runs all of these on every push. There are no component tests, and nothing tests the phone's screens.
- Don't run `next build` while `make dev` is running: both write `apps/web/.next`, and the build breaks the dev server's chunks.

## 10. Known limitations

Open work and known limits are in `docs/REMAINING_WORK_PLAN.md`. The ones that shape the design today:

- Reminders are planned on each device; nothing is pushed from the server.
- List endpoints return everything (no pagination).
- "Today" is the viewer's local day, but weekly dashboard buckets use the server's time.
- Tags are a table for resources and JSON on tasks.
