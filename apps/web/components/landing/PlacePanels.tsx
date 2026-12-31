"use client";

import { useState } from "react";
import type { Quadrant } from "@mogoj/shared";
import { MARK_PATHS } from "@/lib/mogojMarkPaths";
import { cn } from "@/lib/utils";
import { PLACE_ORDER, PLACES, textOn } from "./quadrants";

const DETAILS: Record<Quadrant, { line: string; items: [name: string, note: string][] }> = {
  projects: {
    line: "Outcomes with a finish line, tracked on Kanban, list or timeline.",
    items: [["Portfolio relaunch", "2 of 5 tasks done"], ["Half marathon", "1 of 4 tasks done"], ["Northwind rebrand", "1 of 4 tasks done"]],
  },
  areas: {
    line: "Ongoing responsibilities like Health, Work or Home, each with its own dashboard.",
    items: [["Health", "Half marathon"], ["Clients", "Northwind rebrand"], ["Home", "Water the plants"]],
  },
  resources: {
    line: "Rich-text notes, links and files you'll want again.",
    items: [["Pasta recipe", "Note"], ["Article on sleep", "Link"], ["Brand guidelines", "File"]],
  },
  archive: {
    line: "Finished or paused work, out of the way but one search away.",
    items: [["2025 tax papers", "Resource"], ["Move to the new flat", "Finished project"], ["Guitar lessons", "Paused area"]],
  },
};

/** Each piece of the mark on its own, cut from the whole */
const PIECE_BOX: Record<Quadrant, string> = {
  projects: "200 188 350 344",
  areas: "556 188 350 344",
  resources: "200 554 350 344",
  archive: "556 554 350 344",
};

/** The four places coloured like the logo: the one you point at (or tap) opens and lights up, the rest are graphite. */
export function PlacePanels() {
  const [open, setOpen] = useState<Quadrant>("projects");
  const weights = PLACE_ORDER.map((name) => (name === open ? "minmax(0,3.2fr)" : "minmax(0,1fr)")).join(" ");
  return (
    <div
      style={{ "--cols": weights } as React.CSSProperties}
      className="grid gap-3 transition-[grid-template-columns] duration-500 ease-soft lg:h-[27rem] lg:grid-cols-(--cols)"
    >
      {PLACE_ORDER.map((name) => {
        const { name: title, icon: Icon } = PLACES[name];
        const { line, items } = DETAILS[name];
        const active = name === open;
        return (
          <section
            key={name}
            onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(name)}
            style={{ color: textOn(active) }}
            className="spotlight spotlight-bright flex bg-linear-to-br from-graphite-light to-graphite transition-colors duration-500 flex-col overflow-hidden rounded-3xl"
          >
            {/* The light: a blue layer that fades in, since a gradient can't be transitioned */}
            <span
              aria-hidden
              className={cn("pointer-events-none absolute inset-0 rounded-[inherit] bg-brand transition-opacity duration-500 ease-soft", !active && "opacity-0")}
            />
            <svg
              viewBox={PIECE_BOX[name]}
              aria-hidden
              className="pointer-events-none absolute -bottom-10 -right-10 size-60 opacity-[0.1] max-lg:hidden"
            >
              <path d={MARK_PATHS[name]} fill="currentColor" />
            </svg>
            <h3>
              <button
                type="button"
                aria-expanded={active}
                aria-controls={`place-${name}`}
                onClick={() => setOpen(name)}
                onFocus={(e) => e.target.matches(":focus-visible") && setOpen(name)}
                className="relative flex w-full items-center gap-3 whitespace-nowrap p-6 text-left text-xl font-semibold tracking-tight outline-none after:absolute after:inset-2 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-current lg:text-2xl"
              >
                <Icon className="h-6 w-6 shrink-0" />
                {title}
              </button>
            </h3>
            <div
              id={`place-${name}`}
              inert={!active}
              className={cn(
                "relative grid transition-[grid-template-rows,opacity] duration-500 ease-soft lg:mt-auto lg:grid-rows-[1fr]",
                active ? "grid-rows-[1fr] opacity-100 lg:delay-100" : "grid-rows-[0fr] opacity-0 lg:duration-150",
              )}
            >
              {/* Fixed width on desktop, so the text doesn't re-wrap while the panel opens */}
              <div className="min-h-0 overflow-hidden lg:w-[31rem] xl:w-[36rem]">
                <div className="px-6 pb-6">
                  <p className="max-w-md text-lg font-medium text-pretty">{line}</p>
                  <ul className="mt-5">
                    {items.map(([item, note]) => (
                      <li key={item} className="flex items-baseline justify-between gap-4 border-t border-current/25! py-2.5">
                        <span className="font-medium">{item}</span>
                        <span className="text-sm">{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
