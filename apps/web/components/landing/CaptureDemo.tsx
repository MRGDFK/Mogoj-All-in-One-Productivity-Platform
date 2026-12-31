"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m, useInView, useReducedMotion } from "motion/react";
import { format } from "date-fns";
import { ArrowUp, Bell, Calendar, Compass, FolderKanban, Inbox } from "lucide-react";
import { parseCapture, type CaptureToken, type EntityToken, type ParsedCapture } from "@mogoj/shared";
import { PRIORITY_LABELS, PriorityIcon } from "@/components/shared/PriorityIcon";
import { EASE_SOFT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Example projects and areas, so "@" and "#" have something to find without an account. */
const PROJECTS = [
  { id: "Half marathon", area: "Health" },
  { id: "Portfolio relaunch", area: "Studio" },
  { id: "Northwind rebrand", area: "Clients" },
];
const AREAS = ["Health", "Home", "Studio", "Clients", "Learning"];

const EXAMPLES = [
  "Long run sunday 7am !high @Half marathon",
  "Pay rent on 5 jan at 2pm !critical #Home",
  "Call the dentist tomorrow 10am #Health",
  "Read about sleep next friday !low",
];

const NAMES = [
  ...PROJECTS.map((p) => ({ kind: "project" as const, char: "@", id: p.id })),
  ...AREAS.map((id) => ({ kind: "area" as const, char: "#", id })),
];

function findEntities(text: string): EntityToken[] {
  const lower = text.toLowerCase();
  return NAMES.flatMap(({ kind, char, id }) => {
    const start = lower.indexOf((char + id).toLowerCase());
    return start < 0 ? [] : [{ kind, id, start, end: start + id.length + 1 }];
  });
}

/** The same tints as the app's own capture field */
const TINT: Record<CaptureToken["kind"], string> = {
  date: "bg-brand/40",
  time: "bg-brand/40",
  priority: "bg-prio-high/45",
  project: "bg-white/20",
  area: "bg-white/20",
};

const TEXT = "whitespace-pre-wrap break-words px-5 py-5 text-xl leading-snug sm:px-7 sm:text-2xl";
const PILL = "inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.07] px-3 text-sm font-medium";
const TYPE_MS = 42;

const at = (parsed: ParsedCapture) => new Date(`${parsed.date}T${parsed.time ?? "12:00"}`);
const token = (parsed: ParsedCapture, kind: CaptureToken["kind"]) => parsed.tokens.find((t) => t.kind === kind)?.value;

/** Quick Capture, for real: the same parser the app uses, reading what the visitor types. */
export function CaptureDemo() {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  /** Still showing the sentence nobody asked for: the first click into the field clears it */
  const untouched = useRef(true);
  const seen = useInView(root, { once: true, amount: 0.5 });
  const reduced = useReducedMotion();
  const [text, setText] = useState("");
  /** The sentence being typed for the visitor; null once they take over */
  const [script, setScript] = useState<string | null>(EXAMPLES[0]!);
  const [inbox, setInbox] = useState<{ id: number; title: string; when: string | null }[]>([
    { id: 0, title: "Ask Sam about the invoice", when: null },
  ]);

  useEffect(() => {
    if (!seen || script === null) return;
    if (reduced) {
      setText(script);
      return;
    }
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      setText(script.slice(0, n));
      if (n >= script.length) clearInterval(timer);
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [seen, script, reduced]);

  // Nothing is typed on the server, so the visitor's own clock is the only one ever read
  const parsed = parseCapture(text, new Date(), { entities: findEntities(text) });
  const project = token(parsed, "project");
  const area = PROJECTS.find((p) => p.id === project)?.area ?? token(parsed, "area");
  const understood = Boolean(parsed.date || parsed.priority || area);

  function capture() {
    if (!parsed.title) return;
    const when = parsed.date ? format(at(parsed), parsed.time ? "EEE, MMM d 'at' p" : "EEE, MMM d") : null;
    setInbox((items) => [{ id: (items[0]?.id ?? 0) + 1, title: parsed.title, when }, ...items].slice(0, 3));
    setScript(null);
    setText("");
  }

  return (
    <div ref={root}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          capture();
          field.current?.focus();
        }}
        className="spotlight rounded-3xl bg-background text-foreground shadow-[0_30px_60px_rgb(10_14_28/0.35)] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ink"
      >
        <div className="relative">
          {/* The mirror sets the height and paints what was recognised; the real field lies on top */}
          <div aria-hidden className={cn("min-h-28 text-transparent", TEXT)}>
            <Mirror text={text} tokens={parsed.tokens} />
          </div>
          <textarea
            ref={field}
            value={text}
            rows={1}
            maxLength={160}
            enterKeyHint="done"
            aria-label="Try Quick Capture"
            placeholder="What's on your mind?"
            onFocus={() => {
              setScript(null);
              if (untouched.current) setText("");
              untouched.current = false;
            }}
            onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              capture();
            }}
            className={cn("absolute inset-0 size-full resize-none overflow-hidden bg-transparent caret-brand outline-none placeholder:text-muted-foreground", TEXT)}
          />
        </div>

        <div className="flex items-end gap-3 px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="flex min-h-[8rem] flex-1 flex-wrap content-end items-center gap-2 sm:min-h-[5.25rem]">
            {!understood && <p className="flex h-9 items-center text-sm text-muted-foreground">Try “tomorrow 2pm”, !high, @Half marathon or #Home</p>}
            <AnimatePresence initial={false} mode="popLayout">
              {parsed.date && (
                <Pill key="date">
                  <Calendar className="h-4 w-4 text-brand" />
                  {format(at(parsed), parsed.time ? "EEE, MMM d · p" : "EEE, MMM d")}
                  {parsed.time && !parsed.timePast && <Bell className="h-4 w-4 text-brand" aria-label="with a reminder" />}
                </Pill>
              )}
              {parsed.priority && (
                <Pill key="priority">
                  <PriorityIcon priority={parsed.priority} size={16} />
                  {PRIORITY_LABELS[parsed.priority]}
                </Pill>
              )}
              {project && (
                <Pill key="project">
                  <FolderKanban className="h-4 w-4 text-muted-foreground" />
                  {project}
                </Pill>
              )}
              {area && (
                <Pill key="area">
                  <Compass className="h-4 w-4 text-muted-foreground" />
                  {area}
                </Pill>
              )}
            </AnimatePresence>
          </div>
          <button
            type="submit"
            disabled={!parsed.title}
            aria-label="Capture to Inbox"
            className="spotlight flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-ink transition-[opacity,scale] duration-(--dur-base) hover:scale-105 active:scale-95 disabled:opacity-35 disabled:hover:scale-100"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              untouched.current = false;
              setText("");
              setScript(example);
            }}
            className={cn(
              "spotlight spotlight-bright min-h-10 rounded-full border border-ink/30! px-4 py-2 text-left text-sm font-medium transition-colors hover:border-ink/70!",
              script === example && "border-ink! bg-ink/10",
            )}
          >
            {example}
          </button>
        ))}
      </div>

      <div role="status" className="mt-6 min-h-16">
        <AnimatePresence initial={false}>
          {inbox.map((item) => (
            <m.p
              key={item.id}
              layout
              initial={{ opacity: 0, y: -28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE_SOFT }}
              className="flex items-center gap-3 border-t border-ink/25! py-3"
            >
              <Inbox className="h-5 w-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
              <span className="shrink-0 text-sm">{item.when ?? "In your Inbox"}</span>
            </m.p>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Pill({ ref, children }: { ref?: React.Ref<HTMLSpanElement>; children: React.ReactNode }) {
  return (
    <m.span
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.8, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.3, ease: EASE_SOFT }}
      className={PILL}
    >
      {children}
    </m.span>
  );
}

function Mirror({ text, tokens }: { text: string; tokens: CaptureToken[] }) {
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (const t of tokens) {
    parts.push(
      text.slice(from, t.start),
      <mark key={`${t.kind}-${t.start}`} className={cn("rounded-md box-decoration-clone text-transparent", TINT[t.kind])}>
        {text.slice(t.start, t.end)}
      </mark>,
    );
    from = t.end;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
      {"\u200b"}
    </>
  );
}
