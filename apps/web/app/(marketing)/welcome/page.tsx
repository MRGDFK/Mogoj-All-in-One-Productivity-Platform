import type { Metadata } from "next";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheck,
  Columns3,
  Compass,
  Download,
  FileText,
  FolderKanban,
  GanttChart,
  Inbox,
  Keyboard,
  ListFilter,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { MogojMark } from "@/components/layout/MogojMark";

export const metadata: Metadata = {
  title: "Mogoj · Clear your head. Keep everything else.",
  description:
    "A calm home for your projects, responsibilities and ideas. Built on PARA and Getting Things Done, with quick capture, Kanban, timelines and an Android app.",
  alternates: { canonical: "https://mogoj.app" },
  openGraph: {
    title: "Mogoj · Clear your head. Keep everything else.",
    description: "Projects, areas, resources and an inbox for every stray thought. On the web and Android.",
    url: "https://mogoj.app",
    siteName: "Mogoj",
    type: "website",
  },
};

const APK = "/download/android";

const PANEL =
  "rounded-3xl border border-white/10 bg-white/[0.035] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]";

const FLOW: { icon: LucideIcon; name: string; line: string }[] = [
  { icon: Inbox, name: "Capture", line: "One shortcut, from anywhere. The thought lands in your Inbox and leaves your head." },
  { icon: ListFilter, name: "Clarify", line: "When you have a minute, decide what each item is: a task, an idea, a project." },
  { icon: FolderKanban, name: "Organize", line: "File it once into a project, an area or a resource. Nothing floats around." },
  { icon: CircleCheck, name: "Do", line: "HQ lines up today's tasks as a single route, so you always know the next stop." },
];

const PARA: { icon: LucideIcon; name: string; line: string }[] = [
  { icon: FolderKanban, name: "Projects", line: "Outcomes with a finish line, tracked on Kanban, list or timeline." },
  { icon: Compass, name: "Areas", line: "Ongoing responsibilities like Health, Work or Home, each with its own dashboard." },
  { icon: FileText, name: "Resources", line: "Rich-text notes, links and files you'll want again." },
  { icon: Archive, name: "Archive", line: "Finished or paused work, out of the way but one search away." },
];

const FEATURES: { icon: LucideIcon; name: string; line: string }[] = [
  { icon: Keyboard, name: "Quick capture", line: "Your own shortcut opens a capture box on any page. Type, Enter, done." },
  { icon: Columns3, name: "Kanban that moves", line: "Drag tasks and projects across columns, with colours you choose." },
  { icon: GanttChart, name: "Timeline", line: "See projects and tasks over weeks. Drag to reschedule, stretch to resize." },
  { icon: CalendarDays, name: "Calendar", line: "A month view of everything due, with reminders that actually remind you." },
];

const ROUTE = [
  { time: "09:30", title: "Review client brief", tag: "Work", done: true },
  { time: "11:00", title: "Draft homepage copy", tag: "Portfolio site", done: true },
  { time: "14:00", title: "Book dentist appointment", tag: "Health", done: false, current: true },
  { time: "17:30", title: "Read: Building a Second Brain, ch. 3", tag: "Resources", done: false },
];

export default function LandingPage() {
  return (
    <div className="relative overflow-x-clip">
      {/* Soft light behind the hero, no imagery needed */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_50%_at_50%_0%,rgb(124_156_255/0.16),transparent_70%)]"
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="inline-flex items-center gap-2.5 text-lg font-medium">
          <MogojMark size={24} />
          Mogoj
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <a href="#how" className="hidden rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground sm:block">
            How it works
          </a>
          <a href="#android" className="hidden rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground sm:block">
            Android
          </a>
          <Link href="/login" className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground">
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="relative">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl xl:text-[3.5rem] xl:leading-[1.08]">
              Clear your head.
              <br />
              <span className="text-muted-foreground">Keep everything else.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground text-pretty">
              Mogoj is a calm home for your projects, responsibilities and ideas. Capture a thought in a second, sort it
              when you&apos;re ready, and see exactly what today needs.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="spotlight inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Start for free <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={APK}
                className="spotlight inline-flex h-12 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-6 font-medium transition-colors hover:bg-white/[0.08]"
              >
                <Download className="h-4 w-4" /> Download for Android
              </a>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Free. Works in your browser and on Android.</p>
          </div>

          <DayLine />
        </section>

        {/* GTD flow */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20">
          <SectionTitle kicker="How it works" title="Capture now. Decide later.">
            Built on Getting Things Done: your head is for having ideas, not holding them. Every thought takes the same
            short route.
          </SectionTitle>
          <ol className="relative mt-12 grid gap-6 md:grid-cols-4">
            <span
              aria-hidden
              className="absolute left-[12.5%] right-[12.5%] top-6 hidden h-px bg-gradient-to-r from-[var(--ring)] via-white/25 to-white/10 md:block"
            />
            {FLOW.map(({ icon: Icon, name, line }, i) => (
              <li key={name} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
                <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#121419] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-muted-foreground">Stop {i + 1}</p>
                  <p className="font-medium">{name}</p>
                  <p className="mt-2 max-w-xs text-sm text-muted-foreground text-pretty">{line}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* PARA */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="PARA" title="Four places. Everything fits.">
            Instead of endless folders, Mogoj sorts your life by how soon you&apos;ll act on it. You&apos;ll never wonder
            where something went.
          </SectionTitle>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARA.map(({ icon: Icon, name, line }) => (
              <div key={name} className={`spotlight ${PANEL} p-6`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-black/40">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-5 text-lg font-medium">{name}</p>
                <p className="mt-2 text-sm text-muted-foreground text-pretty">{line}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="The tools" title="See your work the way you think.">
            The same tasks and projects, from whichever angle helps right now.
          </SectionTitle>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {FEATURES.map(({ icon: Icon, name, line }) => (
              <div key={name} className={`spotlight ${PANEL} flex gap-5 p-6`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-black/40">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium">{name}</p>
                  <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{line}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Android */}
        <section id="android" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20">
          <div className={`${PANEL} grid gap-10 p-8 sm:p-12 lg:grid-cols-[1fr_1fr]`}>
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black/40">
                <Smartphone className="h-6 w-6" />
              </span>
              <h2 className="mt-6 text-3xl font-semibold tracking-tight text-balance">Mogoj in your pocket.</h2>
              <p className="mt-3 max-w-md text-muted-foreground text-pretty">
                The Android app syncs with the web, so a thought captured on the bus is waiting on your desk. Download it
                straight from here. No Play Store needed.
              </p>
              <a
                href={APK}
                className="spotlight mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Download className="h-4 w-4" /> Download the APK
              </a>
              <p className="mt-3 text-xs text-muted-foreground">Android 8 or newer. Always the latest version.</p>
            </div>
            <ol className="space-y-5 self-center">
              {[
                ["Download", "Tap the button on your phone. Chrome may ask you to confirm the download."],
                ["Allow the install", "Open the file. If Android asks, allow installs from your browser for this one app."],
                ["Sign in", "Use the same account as on the web. Everything is already there."],
              ].map(([title, line], i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-sm">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="mt-1 text-sm text-muted-foreground text-pretty">{line}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto flex max-w-3xl flex-col items-center px-5 py-24 text-center">
          <MogojMark size={40} />
          <h2 className="mt-6 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Give every thought a place.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">It takes a minute to set up. A short tour shows you around.</p>
          <Link
            href="/register"
            className="spotlight mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Create your account <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <MogojMark size={16} /> © 2026 Mogoj
          </span>
          <nav className="flex gap-5">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/login" className="hover:text-foreground">Log in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ kicker, title, children }: { kicker: string; title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-medium text-[var(--ring)]">{kicker}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
      <p className="mt-4 text-muted-foreground text-pretty">{children}</p>
    </div>
  );
}

/** Hero visual: a static rendering of HQ's Day Line, today's tasks as stops on one route. */
function DayLine() {
  return (
    <div
      className="glass rounded-3xl border border-white/12 p-6 sm:p-7"
      style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.1), 0 30px 80px rgb(0 0 0 / 0.45)" }}
      aria-label="Example of the Mogoj HQ day view"
      role="img"
    >
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Today</p>
          <p className="text-lg font-medium">Your route</p>
        </div>
        <p className="text-xs text-muted-foreground">2 of 4 stops</p>
      </div>
      <ol className="relative mt-6">
        <span aria-hidden className="absolute bottom-3 left-[7px] top-3 w-px bg-white/12" />
        <span aria-hidden className="absolute left-[7px] top-3 h-[45%] w-px bg-[var(--ring)]" />
        {ROUTE.map((stop) => (
          <li key={stop.title} className="relative flex items-start gap-4 py-3">
            <span
              className={
                stop.done
                  ? "relative z-10 mt-1 flex h-[15px] w-[15px] items-center justify-center rounded-full bg-[var(--ring)]"
                  : stop.current
                    ? "relative z-10 mt-1 h-[15px] w-[15px] rounded-full border-2 border-[var(--ring)] bg-[#121419] shadow-[0_0_12px_var(--ring)]"
                    : "relative z-10 mt-1 h-[15px] w-[15px] rounded-full border border-white/25 bg-[#121419]"
              }
            >
              {stop.done && <Check className="h-2.5 w-2.5 text-[#0a0b0e]" strokeWidth={3} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={stop.done ? "truncate text-muted-foreground line-through decoration-white/25" : "truncate font-medium"}>
                {stop.title}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stop.time} · {stop.tag}
              </p>
            </div>
            {stop.current && (
              <span className="rounded-full border border-[var(--ring)]/40 bg-[var(--ring)]/10 px-2 py-0.5 text-[11px] text-[var(--ring)]">
                Next
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-muted-foreground">
        <Inbox className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Capture a thought…</span>
        <kbd className="rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-foreground">
          ⌘⇧K
        </kbd>
      </div>
    </div>
  );
}
