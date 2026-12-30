<div align="center">

<img src="docs/media/logo.png" width="96" alt="Mogoj logo: four brain-shaped quadrants, one lit blue">

# Mogoj

**Clear your head. Keep everything else.**

A calm home for your projects, responsibilities and ideas, on the web and on Android.

[**Open Mogoj**](https://mogoj.app) · [Download for Android](https://mogoj.app/download/android) · [How to use it](#how-to-use-it) · [Run it locally](#run-it-locally)

</div>

![HQ: today's tasks, the project activity chart, a month calendar and active projects](docs/media/hq.webp)

## What it does

Mogoj combines two simple ideas. **Getting Things Done**: write a thought down the moment you have it, decide later. **PARA**: everything you keep lives in one of four places.

| | What goes there | Example |
|---|---|---|
| **Projects** | Outcomes with a finish line | Relaunch my portfolio |
| **Areas** | Responsibilities that never end | Health, Work, Home |
| **Resources** | Notes, links and files you'll want again | Brand guidelines |
| **Archive** | Finished or paused work | Last year's move |

In front of them sits the **Inbox**, where every new thought lands first.

## Capture at the speed of typing

![Typing "Send invoice to Northwind tomorrow at 2pm !high @Northwind rebrand" into Quick Capture, saving it, and processing it with every detail filled in](docs/media/quick-capture.webp)

Press <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>K</kbd> (<kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>K</kbd> on Windows and Linux) anywhere and write the way you think. Mogoj highlights what it understands as you type.

| Type | You get |
|---|---|
| `today`, `tomorrow`, `friday`, `next monday` | A date |
| `in 3 days`, `in 2 weeks`, `5 jan`, `5/1` (day first) | A date |
| `2pm`, `at 2:30 pm`, `14:00` | A reminder at that exact time |
| `!high` (or `low`, `medium`, `critical`) | A priority |
| `@` | A menu of your projects |
| `#` | A menu of your areas |

Did it read something you meant literally? Click the highlight on the web, or tap the × beside the date in the Android app, and it's plain text again.

## See your work the way you think

![Dragging a card across the Kanban board, then switching to the list, the timeline and the calendar](docs/media/views.webp)

- **Five views of your tasks:** Kanban, list, cards, timeline and calendar. Drag to move, reschedule or resize.
- **HQ:** what's due, what's late, and how your projects are moving, over two weeks or all time.
- **Reminders and repeats:** any task can remind you at an exact time and come back daily, weekly, monthly or yearly.
- **Search everything:** <kbd>⌘</kbd> <kbd>K</kbd> finds any task, project, area or resource by name.
- **Rich notes:** headings, lists, quotes, colours, links and tags.
- **Room to focus:** fold the sidebar down to icons with <kbd>⌘</kbd> <kbd>\\</kbd>.

## Start and end the day in one place

![My Day: a greeting, today's tasks, active projects, the journal and its streak](docs/media/my-day.webp)

**My Day** gathers today's tasks, your active projects and a short journal, with your writing streak right beside it. Past entries live in the **Logbook**.

## In your pocket

<div align="center">
<img src="docs/media/phone.webp" width="760" alt="Mogoj in a phone browser: My Day, Quick Capture and Tasks">
<br><sub>The web app in a phone browser.</sub>
</div>

The **Android app** adds home-screen widgets, a floating capture box you can open over any app, and offline capture that syncs when you're back online. [How to set up its shortcuts and widgets](docs/MOBILE_SHORTCUTS.md).

## How to use it

1. **Capture.** Whenever something crosses your mind, open Quick Capture and save it. Don't sort it yet.
2. **Process.** Once a day, open the **Inbox**. Turn each item into a task, a project or a resource, or discard it. Details you typed are already filled in.
3. **Do.** Open **HQ** or **My Day**, pick from today's tasks and tick them off.
4. **Archive.** When a project is finished, archive it. You can restore it at any time.

| Shortcut | Does |
|---|---|
| <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>K</kbd> | Quick Capture (change it in Settings) |
| <kbd>⌘</kbd> <kbd>↵</kbd> | Save to the Inbox |
| <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>↵</kbd> | Save and add another |
| <kbd>⌘</kbd> <kbd>K</kbd> | Search and jump |
| <kbd>⌘</kbd> <kbd>\\</kbd> | Fold or unfold the sidebar |

**Good to know about reminders:** the web shows them while a Mogoj tab is open. The Android app shows them even when it's closed, once it has been opened since the reminder was set.

---

## For developers

| Part | Built with |
|---|---|
| `apps/web` | Next.js 15, React 19, Tailwind CSS v4, TanStack Query, TipTap |
| `apps/api` | Express, Prisma, PostgreSQL |
| `apps/mobile` | Expo SDK 58, Expo Router (Android first) |
| `packages/shared` | Zod schemas, types and pure logic used by all three |

### Run it locally

You need Node.js 20+, pnpm 9 and Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.local.example apps/web/.env.local
docker compose up -d postgres
```

In `apps/api/.env`, set `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and `CSRF_SECRET` to three different values from `openssl rand -base64 48`. The `R2_*` values are only needed for file uploads. Then:

```bash
pnpm db:migrate   # create the tables
pnpm db:seed      # demo account: demo@mogoj.app / password123
pnpm dev          # web on :3000, API on :4000
```

For the Android app, see [Running in ARCHITECTURE.md](docs/ARCHITECTURE.md#9-configuration-running-and-verification).

### Check your work

```bash
pnpm typecheck && pnpm lint
pnpm test               # unit
pnpm test:integration   # API on the local Postgres (mogoj_test)
pnpm test:e2e           # browser, builds web first
```

### Documentation

- [Architecture](docs/ARCHITECTURE.md): how the system fits together
- [Deployment](docs/DEPLOYMENT.md): Vercel, Neon and Android releases
- [Remaining work](docs/REMAINING_WORK_PLAN.md): what's still open
- [Mobile shortcuts and widgets](docs/MOBILE_SHORTCUTS.md)
