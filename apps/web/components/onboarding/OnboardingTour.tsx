"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, m } from "motion/react";
import {
  Archive,
  ArrowRight,
  Check,
  CircleCheck,
  Compass,
  FileText,
  FolderKanban,
  Inbox,
  ListFilter,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useOnboardingTour } from "@/hooks/useOnboardingTour";
import { useCreateInboxItem } from "@/hooks/useInbox";
import { useQuickCaptureShortcut } from "@/hooks/useQuickCaptureShortcut";
import { getApiErrorMessage } from "@/lib/api";
import { buildInboxCapture } from "@/lib/inboxCapture";
import { formatShortcut, isMacPlatform } from "@/lib/shortcut";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shared/Button";
import { MogojMark } from "@/components/layout/MogojMark";

const STEPS = ["welcome", "para", "flow", "capture", "done"] as const;
type Step = (typeof STEPS)[number];

const TILE =
  "spotlight relative rounded-2xl border border-white/10 bg-white/[0.035] p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]";

const PARA: { icon: LucideIcon; name: string; line: string; example: string }[] = [
  { icon: FolderKanban, name: "Projects", line: "Outcomes with a finish line.", example: "Launch the portfolio site" },
  { icon: Compass, name: "Areas", line: "Responsibilities you keep up, with no end date.", example: "Health, Finances, Work" },
  { icon: FileText, name: "Resources", line: "Things worth keeping for later.", example: "Recipes, design notes, articles" },
  { icon: Archive, name: "Archive", line: "Finished or paused. Out of sight, never lost.", example: "Last year's trip plan" },
];

const FLOW: { icon: LucideIcon; name: string; line: string }[] = [
  { icon: Inbox, name: "Capture", line: "Get it out of your head the moment it shows up." },
  { icon: ListFilter, name: "Clarify", line: "Later, decide what each item really is." },
  { icon: FolderKanban, name: "Organize", line: "File it into a project, area or resource." },
  { icon: CircleCheck, name: "Do", line: "HQ lines up today's tasks as one route." },
];

/** First-run tour for new accounts: what Mogoj is, PARA, the capture flow, then a real first capture. */
export function OnboardingTour() {
  const { open, name, finish } = useOnboardingTour();
  // Mounted only while open, so a replay from Settings starts again at step one.
  return open ? <Tour name={name} finish={finish} /> : null;
}

function Tour({ name, finish }: { name?: string; finish: () => void }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [captured, setCaptured] = useState<string | null>(null);
  const step: Step = STEPS[index]!;
  const next = () => setIndex((i) => Math.min(i + 1, STEPS.length - 1));

  function done(goTo?: string) {
    finish();
    if (goTo) router.push(goTo);
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && done()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-[8px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          // A stray click outside shouldn't throw away the tour; Esc and "Skip tour" still close it.
          onPointerDownOutside={(e) => e.preventDefault()}
          className="glass-overlay fixed left-1/2 top-1/2 z-[60] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-3xl border border-white/12 p-6 focus:outline-none sm:p-8 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97]"
          style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.1), 0 24px 64px rgb(0 0 0 / 0.5), 0 0 120px -8px rgb(124 156 255 / 0.4)" }}
        >
          <Dialog.Title className="sr-only">Welcome to Mogoj</Dialog.Title>
          <Progress index={index} />

          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6"
            >
              {step === "welcome" && <Welcome name={name} />}
              {step === "para" && <Para />}
              {step === "flow" && <Flow />}
              {step === "capture" && <Capture captured={captured} onCaptured={setCaptured} />}
              {step === "done" && <Done captured={captured} />}
            </m.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between gap-3">
            {step === "done" ? (
              <span />
            ) : (
              <Button variant="ghost" size="sm" onClick={() => done()} className="text-muted-foreground">
                Skip tour
              </Button>
            )}
            <div className="flex gap-2">
              {index > 0 && step !== "done" && (
                <Button variant="outline" onClick={() => setIndex((i) => i - 1)}>
                  Back
                </Button>
              )}
              {step === "welcome" && <Button onClick={next}>Show me how it works <ArrowRight /></Button>}
              {(step === "para" || step === "flow") && <Button onClick={next}>Next <ArrowRight /></Button>}
              {step === "capture" && (
                <Button variant={captured ? "default" : "outline"} onClick={next}>
                  {captured ? "Continue" : "Skip this step"} <ArrowRight />
                </Button>
              )}
              {step === "done" && (
                <>
                  <Button variant="outline" onClick={() => done("/")}>Go to HQ</Button>
                  {captured && <Button onClick={() => done("/inbox")}>Open my Inbox <ArrowRight /></Button>}
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Day Line motif: the tour itself is a short route with one stop per step. */
function Progress({ index }: { index: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Step ${index + 1} of ${STEPS.length}`} role="img">
      {STEPS.map((s, i) => (
        <div key={s} className="flex flex-1 items-center gap-1.5 last:flex-none">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full transition-colors duration-(--dur-base)",
              i <= index ? "bg-[var(--ring)] shadow-[0_0_10px_var(--ring)]" : "bg-white/15",
            )}
          />
          {i < STEPS.length - 1 && (
            <span className="h-px flex-1 overflow-hidden bg-white/10">
              <span
                className="block h-full origin-left bg-[var(--ring)] transition-transform duration-(--dur-slow) ease-soft"
                style={{ transform: `scaleX(${i < index ? 1 : 0})` }}
              />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function Heading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-6">
      <p className="text-xs font-medium text-[var(--ring)]">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight text-balance">{title}</h2>
      {children && <p className="mt-2 text-sm text-muted-foreground text-pretty">{children}</p>}
    </header>
  );
}

function Welcome({ name }: { name?: string }) {
  const first = name?.split(" ")[0];
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <m.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <MogojMark size={56} />
      </m.div>
      <h2 className="mt-6 text-3xl font-semibold tracking-tight text-balance">
        {first ? `Welcome to Mogoj, ${first}.` : "Welcome to Mogoj."}
      </h2>
      <p className="mt-3 max-w-md text-sm text-muted-foreground text-pretty">
        One calm place for everything you&apos;re working on, and everything you might. Mogoj runs on two simple ideas.
        This takes about a minute.
      </p>
    </div>
  );
}

function Para() {
  return (
    <>
      <Heading eyebrow="Idea one · PARA" title="Everything lives in one of four places.">
        Sorted by how soon you&apos;ll act on it, not by topic. That&apos;s the whole filing system.
      </Heading>
      <div className="grid gap-3 sm:grid-cols-2">
        {PARA.map(({ icon: Icon, name, line, example }, i) => (
          <m.div
            key={name}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 + i * 0.07, duration: 0.3 }}
            className={TILE}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/40 text-foreground">
                <Icon className="h-4 w-4" />
              </span>
              <span className="font-medium">{name}</span>
            </div>
            <p className="mt-3 text-sm">{line}</p>
            <p className="mt-1 text-xs text-muted-foreground">e.g. {example}</p>
          </m.div>
        ))}
      </div>
    </>
  );
}

function Flow() {
  return (
    <>
      <Heading eyebrow="Idea two · Getting Things Done" title="Capture now. Decide later.">
        Your head is for having ideas, not holding them. Every thought takes the same short route.
      </Heading>
      <ol className="relative grid gap-3 sm:grid-cols-4">
        <m.span
          aria-hidden
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="absolute left-[12.5%] right-[12.5%] top-5 hidden h-px origin-left bg-gradient-to-r from-[var(--ring)] to-white/20 sm:block"
        />
        {FLOW.map(({ icon: Icon, name, line }, i) => (
          <m.li
            key={name}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.18, duration: 0.3 }}
            className="relative flex gap-3 sm:flex-col sm:items-center sm:text-center"
          >
            <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#14161b] text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-medium">{name}</p>
              <p className="mt-1 text-xs text-muted-foreground text-pretty">{line}</p>
            </div>
          </m.li>
        ))}
      </ol>
    </>
  );
}

function Capture({ captured, onCaptured }: { captured: string | null; onCaptured: (title: string) => void }) {
  const [text, setText] = useState("");
  const create = useCreateInboxItem();
  const { shortcut } = useQuickCaptureShortcut();
  const keys = formatShortcut(shortcut, isMacPlatform());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = buildInboxCapture(text, "task");
    if (!input) return;
    create.mutate(input, {
      onSuccess: () => onCaptured(input.title),
      onError: (err) => toast.error(getApiErrorMessage(err) || "Couldn't capture that"),
    });
  }

  return (
    <>
      <Heading eyebrow="Try it" title="What's on your mind right now?">
        A task, an idea, something you keep forgetting. Type it and press Enter. It goes straight to your Inbox.
      </Heading>
      {captured ? (
        <m.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className={cn(TILE, "flex items-center gap-3")}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--prio-low)]/15 text-[var(--prio-low)]">
            <Check className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{captured}</p>
            <p className="text-xs text-muted-foreground">Captured to your Inbox. You&apos;ll clarify it later.</p>
          </div>
        </m.div>
      ) : (
        <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-white/10 bg-black/40 p-1.5 shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)]">
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Call the dentist about Friday"
            aria-label="Your first capture"
            maxLength={500}
            className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" disabled={!text.trim() || create.isPending}>
            Capture
          </Button>
        </form>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        From anywhere in Mogoj, press{" "}
        {keys.map((k) => (
          <kbd key={k} className="mx-0.5 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            {k}
          </kbd>
        ))}{" "}
        to capture the same way. You can change it in Settings.
      </p>
    </>
  );
}

function Done({ captured }: { captured: string | null }) {
  return (
    <div className="py-2 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--ring)]/15 text-[var(--ring)]">
        <Check className="h-5 w-5" />
      </span>
      <h2 className="mt-5 text-2xl font-semibold tracking-tight">You&apos;re set.</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground text-pretty">
        {captured
          ? "Your first thought is waiting in the Inbox. When you have a minute, open it and decide where it belongs."
          : "Whenever something comes to mind, capture it. When you have a minute, open the Inbox and decide where it belongs."}{" "}
        HQ shows what&apos;s on today&apos;s route.
      </p>
    </div>
  );
}
