"use client";

import { useEffect, useRef, useState } from "react";
import { m, useReducedMotion, useSpring, useTransform } from "motion/react";
import { RotateCcw } from "lucide-react";
import { QUADRANTS, type Quadrant } from "@mogoj/shared";
import { SPRING_STAGE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ColorMark } from "./ColorMark";
import { APART, LIT_AT_REST, MARK_UNITS, PLACE_ORDER, PLACES, textOn } from "./quadrants";
import { useFinePointer } from "./useFinePointer";

interface Thought {
  id: string;
  text: string;
  home: Quadrant;
  why: string;
  /** Where it lies in the pile, in % of the stage */
  x: number;
  y: number;
  turn: number;
}

const THOUGHTS: Thought[] = [
  { id: "portfolio", text: "Relaunch portfolio", home: "projects", why: "It has a finish line, so it's a project.", x: 60, y: 32, turn: -7 },
  { id: "plants", text: "Keep plants alive", home: "areas", why: "It never ends, so it's an area.", x: 30, y: 38, turn: 6 },
  { id: "pasta", text: "Pasta recipe", home: "resources", why: "You'll want it again, so it's a resource.", x: 72, y: 43, turn: 8 },
  { id: "tax", text: "2025 tax papers", home: "archive", why: "Done, but worth keeping. Into the archive.", x: 46, y: 46, turn: -4 },
  { id: "run", text: "Half marathon", home: "projects", why: "Race day is the finish line, so it's a project.", x: 67, y: 55, turn: 4 },
  { id: "budget", text: "Team budget", home: "areas", why: "You look after it all year, so it's an area.", x: 29, y: 56, turn: -9 },
  { id: "sleep", text: "Article on sleep", home: "resources", why: "It's something to look up later, so it's a resource.", x: 49, y: 64, turn: 5 },
];

const SETTLE = { type: "spring", stiffness: 170, damping: 22, mass: 0.9 } as const;

/** Distances from the centre, in % of the stage */
const COLUMN = 20.5;
const LABEL_ROW = 30.5;
const ROWS = [22.5, 14.5];
/** Dropped this close to the centre, a thought just goes back on the pile */
const PILE_RADIUS = 0.1;

/** The hero: a pile of loose thoughts on the open mark. Put them all away and the mark closes. */
export function ThoughtSorter() {
  const stage = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const [filed, setFiled] = useState<string[]>([]);
  const [over, setOver] = useState<Quadrant | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const done = filed.length === THOUGHTS.length;
  const progress = filed.length / THOUGHTS.length;
  const together = useSpring(0, { stiffness: 170, damping: 22, mass: 0.9 });
  useEffect(() => {
    if (reduced) together.jump(progress);
    else together.set(progress);
  }, [together, progress, reduced]);

  const { rotateX, rotateY } = useTilt(!reduced && fine);
  const open = (APART * (1 - progress) * 100) / MARK_UNITS;
  // The place a thought is held over lights up; otherwise it is Projects, as in the logo
  const lit = over ?? LIT_AT_REST;
  const move = reduced ? { duration: 0 } : SETTLE;

  function file(thought: Thought, dropped?: Quadrant) {
    setFiled((ids) => (ids.includes(thought.id) ? ids : [...ids, thought.id]));
    const missed = dropped && dropped !== thought.home;
    setMessage(missed ? `Not quite. ${thought.why}` : thought.why);
  }

  function toggle(thought: Thought) {
    if (dragged.current) return;
    if (!filed.includes(thought.id)) return file(thought);
    setFiled((ids) => ids.filter((id) => id !== thought.id));
    setMessage(`“${thought.text}” is back on your mind.`);
  }

  function quadrantAt(e: MouseEvent | TouchEvent | PointerEvent): Quadrant | null {
    const box = stage.current?.getBoundingClientRect();
    if (!box || !("clientX" in e)) return null;
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    if (Math.hypot(x, y) < PILE_RADIUS || Math.max(Math.abs(x), Math.abs(y)) > 0.6) return null;
    return PLACE_ORDER.find((name) => QUADRANTS[name].x === Math.sign(x) && QUADRANTS[name].y === Math.sign(y)) ?? null;
  }

  return (
    <div className="mx-auto w-full max-w-[min(38rem,68svh)] max-lg:max-w-[30rem]">
      <div className="[perspective:1100px]">
        <m.div ref={stage} style={{ rotateX, rotateY }} className="relative aspect-square">
          <ColorMark together={together} lit={lit} className="absolute inset-[3%] size-[94%]" />

          {PLACE_ORDER.map((name) => {
            const at = QUADRANTS[name];
            return (
              <m.p
                key={name}
                initial={false}
                animate={{ left: `${50 + at.x * (COLUMN + open)}%`, top: `${50 + at.y * (LABEL_ROW + open)}%` }}
                transition={move}
                style={{ translate: "-50% -50%", color: textOn(name === lit) }}
                className="pointer-events-none absolute transition-colors duration-(--dur-base) text-lg font-semibold tracking-tight sm:text-2xl"
              >
                {PLACES[name].name}
              </m.p>
            );
          })}

          {THOUGHTS.map((t, i) => {
            const at = QUADRANTS[t.home];
            const away = filed.includes(t.id);
            const row = away ? filed.filter((id) => THOUGHTS.find((x) => x.id === id)!.home === t.home).indexOf(t.id) : 0;
            const place = away
              ? { left: `${50 + at.x * (COLUMN + open)}%`, top: `${50 + at.y * (ROWS[row]! + open)}%`, rotate: 0 }
              : { left: `${t.x}%`, top: `${t.y}%`, rotate: t.turn };
            return (
              <m.button
                key={t.id}
                type="button"
                aria-pressed={away}
                aria-label={away ? `${t.text}, in ${PLACES[t.home].name}. Take it back out` : `Put away: ${t.text}`}
                initial={false}
                animate={place}
                transition={move}
                drag={fine && !away}
                dragSnapToOrigin
                dragTransition={{ bounceStiffness: 220, bounceDamping: 24 }}
                whileDrag={{ scale: 1.08, zIndex: 40 }}
                whileHover={away ? undefined : { scale: 1.05 }}
                onPointerDown={() => (dragged.current = false)}
                onDragStart={() => (dragged.current = true)}
                onDrag={(e) => setOver(quadrantAt(e))}
                onDragEnd={(e) => {
                  const dropped = quadrantAt(e);
                  setOver(null);
                  if (dropped) file(t, dropped);
                }}
                // Keyboard and screen-reader clicks have no pointer before them, so they must not see an old drag
                onClick={(e) => {
                  if (e.detail === 0) dragged.current = false;
                  toggle(t);
                }}
                style={{ position: "absolute", translate: "-50% -50%", color: away ? textOn(t.home === lit) : "var(--ink)", zIndex: away ? 1 : 10 + i, animationDelay: `${120 + i * 60}ms` }}
                className={cn(
                  "thought-in spotlight spotlight-bright touch-hit whitespace-nowrap rounded-full font-medium outline-none transition-[background-color,color,box-shadow,padding] duration-(--dur-slow) focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  away
                    ? "px-2 py-0.5 text-xs hover:bg-white/15 sm:text-base"
                    : "bg-foreground px-3.5 py-2 text-xs shadow-[0_10px_24px_rgb(0_0_0/0.35)] sm:px-5 sm:py-3 sm:text-base",
                  !away && (fine ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"),
                )}
              >
                {t.text}
              </m.button>
            );
          })}
        </m.div>
      </div>

      <div className="mt-4 flex min-h-12 flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center">
        <p role="status" className="text-pretty">
          {done ? (
            <span className="font-medium">All seven put away, and none of it lost.</span>
          ) : (
            (message ?? (
              <>
                <span className="pointer-coarse:hidden">Drag each thought where it belongs, or just click it.</span>
                <span className="hidden pointer-coarse:inline">Tap a thought to put it away.</span>
              </>
            ))
          )}
        </p>
        {done && (
          <button
            type="button"
            onClick={() => {
              setFiled([]);
              setMessage(null);
            }}
            className="spotlight inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm font-medium transition-colors hover:bg-white/[0.1]"
          >
            <RotateCcw className="h-4 w-4" /> Again
          </button>
        )}
      </div>
    </div>
  );
}

/** The stage turns a few degrees towards the pointer. */
function useTilt(enabled: boolean) {
  const x = useSpring(0, SPRING_STAGE);
  const y = useSpring(0, SPRING_STAGE);
  useEffect(() => {
    if (!enabled) return;
    const onPointer = (e: PointerEvent) => {
      x.set((e.clientX / window.innerWidth) * 2 - 1);
      y.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    document.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onPointer);
      x.set(0);
      y.set(0);
    };
  }, [enabled, x, y]);
  return { rotateX: useTransform(y, (v) => v * -7), rotateY: useTransform(x, (v) => v * 9) };
}
