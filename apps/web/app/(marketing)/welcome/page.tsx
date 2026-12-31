import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { Magnetic } from "@/components/auth/Magnetic";
import { CaptureDemo } from "@/components/landing/CaptureDemo";
import { PhoneFan } from "@/components/landing/PhoneFan";
import { PlacePanels } from "@/components/landing/PlacePanels";
import { ClosingMark, HqShot } from "@/components/landing/ScrollPieces";
import { ThoughtSorter } from "@/components/landing/ThoughtSorter";
import { ViewsDemo } from "@/components/landing/ViewsDemo";
import { MogojMark } from "@/components/layout/MogojMark";
import { MotionProvider } from "@/providers/MotionProvider";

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

const WRAP = "mx-auto max-w-[84rem] px-5 sm:px-8";
const H2 = "max-w-3xl text-[clamp(2.25rem,5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-balance";
const CTA =
  "spotlight inline-flex h-13 items-center justify-center gap-2 rounded-2xl px-7 text-base font-semibold transition-colors";

const INSTALL = [
  ["Download", "Tap the button on your phone. Chrome may ask you to confirm the download."],
  ["Allow the install", "Open the file. If Android asks, allow installs from your browser for this one app."],
  ["Sign in", "Use the same account as on the web. Everything is already there."],
];

export default function LandingPage() {
  return (
    <MotionProvider>
      <div className="relative overflow-x-clip">
        <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-background">
          <div className={`${WRAP} flex h-16 items-center justify-between`}>
            <Link href="/" className="inline-flex items-center gap-2.5 text-lg font-medium">
              <MogojMark size={24} />
              Mogoj
            </Link>
            <nav className="flex items-center gap-1 text-sm sm:gap-2">
              <a href="#how" className="hidden rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:block">
                How it works
              </a>
              <a href="#android" className="hidden rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:block">
                Android
              </a>
              <Link href="/login" className="rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">
                Log in
              </Link>
              <Link
                href="/register"
                className="spotlight rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Get started
              </Link>
            </nav>
          </div>
        </header>

        <main>
          <section className={`${WRAP} grid items-center gap-x-10 gap-y-12 pb-16 pt-12 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-2 lg:py-8`}>
            <div>
              <h1 className="text-[clamp(2.6rem,4.5vw,4.1rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
                <span className="block text-balance">Clear your head.</span>
                <span className="block text-balance text-primary">Keep everything else.</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg text-pretty lg:text-xl">
                Mogoj is a calm home for your projects, responsibilities and ideas. Capture a thought in a second, sort it
                when you&apos;re ready, and see exactly what today needs.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Magnetic>
                  <Link href="/register" className={`${CTA} bg-primary text-primary-foreground hover:bg-brand-soft`}>
                    Start for free <ArrowRight className="h-5 w-5" />
                  </Link>
                </Magnetic>
                <a href={APK} className={`${CTA} border border-white/20 bg-white/[0.04] hover:bg-white/[0.1]`}>
                  <Download className="h-5 w-5" /> Download for Android
                </a>
              </div>
              <p className="mt-5 text-sm text-muted-foreground">Free. Works in your browser and on Android.</p>
            </div>
            <ThoughtSorter />
          </section>

          <section id="how" className="scroll-mt-16 bg-brand text-ink selection:bg-ink/25">
            <div className={`${WRAP} grid gap-x-16 gap-y-10 py-20 lg:grid-cols-[0.85fr_1fr] lg:py-28`}>
              <div>
                <h2 className={H2}>Write it the way you&apos;d say it.</h2>
                <p className="mt-6 max-w-md text-lg font-medium text-pretty">
                  Your own shortcut opens this box on any page. Mogoj picks out the day, the time, the priority and the
                  project as you type. Decide the rest later, from your Inbox.
                </p>
                <p className="mt-4 max-w-md text-pretty">
                  It&apos;s built on Getting Things Done: your head is for having ideas, not holding them.
                </p>
              </div>
              <CaptureDemo />
            </div>
          </section>

          <section className={`${WRAP} py-24 lg:py-32`}>
            <h2 className={H2}>Sorted by how soon you&apos;ll act on it.</h2>
            <p className="mb-12 mt-5 max-w-xl text-lg text-muted-foreground text-pretty">
              Four places instead of endless folders. That&apos;s the PARA method, and it means you never wonder where
              something went.
            </p>
            <PlacePanels />
          </section>

          <section className={`${WRAP} pb-24 lg:pb-32`}>
            <h2 className={H2}>See your work the way you think.</h2>
            <p className="mb-10 mt-5 max-w-xl text-lg text-muted-foreground text-pretty">
              The same tasks, from whichever angle helps right now. Go on, move something.
            </p>
            <ViewsDemo />
          </section>

          <section className={`${WRAP} pb-28 lg:pb-36`}>
            <h2 className={`${H2} mx-auto text-center`}>Then open HQ and start.</h2>
            <p className="mx-auto mb-12 mt-5 max-w-xl text-center text-lg text-muted-foreground text-pretty">
              Today&apos;s tasks, your active projects and what&apos;s waiting in the Inbox, on one screen.
            </p>
            <HqShot />
          </section>

          <section id="android" className="scroll-mt-16 bg-linear-to-br from-graphite-light to-graphite text-white">
            <div className={`${WRAP} grid items-center gap-x-16 gap-y-14 py-20 lg:grid-cols-2 lg:py-28`}>
              <div>
                <h2 className={H2}>Mogoj in your pocket.</h2>
                <p className="mt-6 max-w-md text-lg font-medium text-pretty">
                  The Android app syncs with the web, so a thought captured on the bus is waiting on your desk. Download it
                  straight from here. No Play Store needed.
                </p>
                <a href={APK} className={`${CTA} mt-8 bg-primary text-primary-foreground hover:bg-brand-soft`}>
                  <Download className="h-5 w-5" /> Download the APK
                </a>
                <p className="mt-3 text-sm">Android 8 or newer. Always the latest version.</p>
                <ol className="mt-10 max-w-lg">
                  {INSTALL.map(([title, line], i) => (
                    <li key={title} className="flex gap-5 border-t border-white/20! py-4">
                      <span className="w-4 shrink-0 text-lg font-semibold tabular-nums">{i + 1}</span>
                      <div>
                        <p className="text-lg font-semibold">{title}</p>
                        <p className="mt-0.5 text-pretty">{line}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
              <PhoneFan />
            </div>
          </section>

          <section className="px-5 py-28 text-center lg:py-36">
            <ClosingMark />
            <h2 className={`${H2} mx-auto mt-14`}>Give every thought a place.</h2>
            <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground text-pretty">
              It takes a minute to set up. A short tour shows you around.
            </p>
            <Magnetic className="mt-9 inline-block">
              <Link href="/register" className={`${CTA} bg-primary text-primary-foreground hover:bg-brand-soft`}>
                Create your account <ArrowRight className="h-5 w-5" />
              </Link>
            </Magnetic>
          </section>
        </main>

        <footer className="border-t border-white/10">
          <div className={`${WRAP} flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-muted-foreground`}>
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
    </MotionProvider>
  );
}
