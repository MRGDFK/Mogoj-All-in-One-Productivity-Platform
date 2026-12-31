"use client";

import { useRef, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { CalendarDays, Check, Columns3, GanttChart, List, type LucideIcon } from "lucide-react";
import type { Priority } from "@mogoj/shared";
import { PriorityIcon } from "@/components/shared/PriorityIcon";
import { SPRING_GLIDE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFinePointer } from "./useFinePointer";

type View = "board" | "list" | "timeline" | "calendar";
interface Task {
  id: string;
  title: string;
  project: string;
  priority: Priority;
  /** Index into STATUSES */
  status: number;
  /** Day of the two weeks shown, 0..13, and how many days it takes */
  day: number;
  days: number;
}

const STATUSES = ["To do", "In progress", "Done"];
/** What you are working on is lit, as in the logo; the rest is graphite, and finished work steps back */
const STATUS_LOOK = ["bg-graphite text-white", "bg-brand text-ink", "bg-secondary text-muted-foreground"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYS = 14;

const TASKS: Task[] = [
  { id: "logo", title: "Send logo options", project: "Northwind rebrand", priority: "critical", status: 1, day: 0, days: 3 },
  { id: "copy", title: "Review homepage copy", project: "Portfolio relaunch", priority: "high", status: 1, day: 2, days: 3 },
  { id: "run", title: "Easy run, 6 km", project: "Half marathon", priority: "medium", status: 2, day: 3, days: 2 },
  { id: "spanish", title: "Spanish lesson, unit 7", project: "Spanish B1", priority: "low", status: 0, day: 5, days: 3 },
  { id: "images", title: "Export case study images", project: "Portfolio relaunch", priority: "medium", status: 0, day: 8, days: 4 },
  { id: "intervals", title: "Interval training", project: "Half marathon", priority: "medium", status: 0, day: 10, days: 3 },
];

const VIEWS: { id: View; name: string; icon: LucideIcon; line: string; touch?: string }[] = [
  { id: "board", name: "Board", icon: Columns3, line: "Drag tasks and projects across columns, with colours you choose.", touch: "Tap a card to move it to the next column." },
  { id: "list", name: "List", icon: List, line: "Everything in one column, soonest first. Tick it off and move on." },
  { id: "timeline", name: "Timeline", icon: GanttChart, line: "See your work over weeks. Drag a bar to reschedule it." },
  { id: "calendar", name: "Calendar", icon: CalendarDays, line: "Everything due, day by day, with reminders that actually remind you." },
];

const HEAD = 40;
const HEIGHT = 444;
const WEEK_HEIGHT = (HEIGHT - HEAD) / 2;

/** Where a task sits in a view: % across, px down. The cards stay the same elements, so switching views moves them. */
function placeOf(view: View, task: Task, tasks: Task[]) {
  const before = tasks.slice(0, tasks.indexOf(task));
  const box = (left: number, width: number, top: number, height: number) => ({ left: `${left}%`, width: `${width}%`, top, height });
  if (view === "board") {
    const above = before.filter((t) => t.status === task.status).length;
    return box((task.status * 100) / 3 + 0.7, 100 / 3 - 1.4, HEAD + above * 67, 60);
  }
  if (view === "list") {
    const byDay = [...tasks].sort((a, b) => a.day - b.day);
    return box(0, 100, 8 + byDay.indexOf(task) * 72, 62);
  }
  if (view === "timeline") return box((task.day / DAYS) * 100, (task.days / DAYS) * 100, HEAD + 12 + before.length * 65, 48);
  const above = before.filter((t) => t.day === task.day).length;
  const cell = 100 / 7;
  return box((task.day % 7) * cell + 0.4, cell - 0.8, HEAD + Math.floor(task.day / 7) * WEEK_HEIGHT + 12 + above * 44, 38);
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** One set of tasks, four views. Whatever changes in one is changed in all of them. */
export function ViewsDemo() {
  const stage = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const [view, setView] = useState<View>("board");
  const [tasks, setTasks] = useState(TASKS);
  const current = VIEWS.find((v) => v.id === view)!;

  const change = (id: string, patch: (t: Task) => Partial<Task>) =>
    setTasks((all) => all.map((t) => (t.id === id ? { ...t, ...patch(t) } : t)));

  function drop(task: Task, e: MouseEvent | TouchEvent | PointerEvent, offsetX: number) {
    const box = stage.current?.getBoundingClientRect();
    if (!box || !("clientX" in e)) return;
    const x = (e.clientX - box.left) / box.width;
    if (view === "board") change(task.id, () => ({ status: clamp(Math.floor(x * 3), 2) }));
    // A bar is grabbed anywhere along its length, so it moves by the distance dragged
    if (view === "timeline") change(task.id, (t) => ({ day: clamp(t.day + Math.round((offsetX / box.width) * DAYS), DAYS - t.days) }));
    if (view === "calendar") {
      const week = clamp(Math.floor((e.clientY - box.top - HEAD) / WEEK_HEIGHT), 1);
      change(task.id, () => ({ day: week * 7 + clamp(Math.floor(x * 7), 6) }));
    }
  }

  function step(task: Task, by: number) {
    if (view === "timeline") change(task.id, (t) => ({ day: clamp(t.day + by, DAYS - t.days) }));
    else if (view === "calendar") change(task.id, (t) => ({ day: clamp(t.day + by, DAYS - 1) }));
    else change(task.id, (t) => ({ status: clamp(t.status + by, 2) }));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div role="group" aria-label="View" className="flex rounded-2xl border border-white/10 bg-black/40 p-1 max-sm:w-full">
          {VIEWS.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={cn(
                "spotlight flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors max-sm:flex-1 max-sm:px-2",
                view === id ? "text-ink" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {view === id && <m.span layoutId="landing-view" transition={SPRING_GLIDE} className="absolute inset-0 rounded-xl bg-foreground" />}
              <Icon className="relative h-4 w-4 max-sm:hidden" />
              <span className="relative">{name}</span>
            </button>
          ))}
        </div>
        <p role="status" className="min-w-0 flex-1 basis-72 text-muted-foreground text-pretty max-sm:min-h-12">
          <span className={cn(current.touch && "pointer-coarse:hidden")}>{current.line}</span>
          {current.touch && <span className="hidden pointer-coarse:inline">{current.touch}</span>}
        </p>
      </div>

      <div ref={stage} style={{ height: HEIGHT }} className="relative mt-6">
        <Backdrop shown={view === "board"}>
          {STATUSES.map((status, i) => (
            <Column key={status} left={(i * 100) / 3 + 0.35} width={100 / 3 - 0.7} className="rounded-2xl bg-white/[0.04]">
              <span className="px-3">{status}</span>
            </Column>
          ))}
        </Backdrop>
        <Backdrop shown={view === "timeline"}>
          {Array.from({ length: DAYS }, (_, i) => (
            <Column key={i} left={(i * 100) / DAYS} width={100 / DAYS} className={cn("border-l border-white/[0.07]", i % 7 > 4 && "bg-white/[0.035]")}>
              <span className="w-full text-center">
                <span className="sm:hidden">{WEEK[i % 7]![0]}</span>
                <span className="max-sm:hidden">{WEEK[i % 7]}</span>
              </span>
            </Column>
          ))}
        </Backdrop>
        <Backdrop shown={view === "calendar"}>
          {WEEK.map((day, i) => (
            <Column key={day} left={(i * 100) / 7} width={100 / 7} className={cn("border-l border-white/[0.07]", i > 4 && "bg-white/[0.035]")}>
              <span className="w-full text-center">{day}</span>
            </Column>
          ))}
          {[0, 1].map((week) => (
            <span key={week} style={{ top: HEAD + week * WEEK_HEIGHT }} className="absolute inset-x-0 h-px bg-white/[0.07]" />
          ))}
        </Backdrop>

        {tasks.map((task) => {
          const finished = task.status === 2;
          // A card on the board steps through the columns; elsewhere a click ticks the task off
          const next = view === "board" ? (task.status + 1) % 3 : finished ? 0 : 2;
          return (
            <m.button
              key={task.id}
              type="button"
              aria-label={`${task.title}, ${STATUSES[task.status]}. Move to ${STATUSES[next]}`}
              initial={false}
              animate={placeOf(view, task, tasks)}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 210, damping: 27 }}
              // Sideways only on the timeline, so a finger can still scroll the page from a bar
              drag={view === "timeline" ? "x" : fine && view !== "list"}
              dragSnapToOrigin
              dragTransition={{ bounceStiffness: 260, bounceDamping: 28 }}
              whileDrag={{ scale: 1.04, zIndex: 20 }}
              onPointerDown={() => (dragged.current = false)}
              onDragStart={() => (dragged.current = true)}
              onDragEnd={(e, info) => drop(task, e, info.offset.x)}
              onClick={(e) => {
                if (dragged.current && e.detail !== 0) return;
                change(task.id, () => ({ status: next }));
              }}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                step(task, e.key === "ArrowRight" ? 1 : -1);
              }}
              style={{ position: "absolute" }}
              className={cn(
                "spotlight spotlight-bright flex items-center gap-3 overflow-hidden rounded-xl px-2.5 text-left outline-none transition-colors duration-(--dur-slow) focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-3.5",
                STATUS_LOOK[task.status],
                view !== "list" && fine && "cursor-grab active:cursor-grabbing",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-current!",
                  finished && "bg-ink",
                  view !== "list" && "max-sm:hidden",
                  view === "calendar" && "hidden",
                )}
              >
                {finished && <Check className="h-3 w-3 text-white" strokeWidth={3.5} />}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-xs font-semibold leading-tight sm:text-sm",
                    view === "board" ? "max-sm:line-clamp-2 sm:truncate" : "truncate",
                    view === "calendar" && "max-sm:invisible",
                    finished && "line-through",
                  )}
                >
                  {task.title}
                </span>
                {(view === "board" || view === "list") && (
                  <span className={cn("block truncate text-xs", view === "board" && "max-sm:hidden")}>{task.project}</span>
                )}
              </span>
              {(view === "board" || view === "list") && !finished && (
                <span className={cn("shrink-0 rounded-full bg-background p-1", view === "board" && "max-sm:hidden")}>
                  <PriorityIcon priority={task.priority} size={16} />
                </span>
              )}
              {view === "list" && (
                <span className="w-18 shrink-0 text-right text-sm font-medium">
                  {task.day > 6 && "Next "}
                  {WEEK[task.day % 7]}
                </span>
              )}
            </m.button>
          );
        })}
      </div>
    </div>
  );
}

function Backdrop({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 transition-opacity duration-(--dur-slow)", shown ? "opacity-100" : "opacity-0")}>
      {children}
    </div>
  );
}

function Column({ left, width, className, children }: { left: number; width: number; className: string; children: React.ReactNode }) {
  return (
    <div style={{ left: `${left}%`, width: `${width}%` }} className={cn("absolute inset-y-0", className)}>
      <p style={{ height: HEAD }} className="flex items-center text-xs font-medium text-muted-foreground">
        {children}
      </p>
    </div>
  );
}
