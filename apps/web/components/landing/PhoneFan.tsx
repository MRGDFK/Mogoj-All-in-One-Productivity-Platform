"use client";

import { useState } from "react";
import Image from "next/image";
import { m } from "motion/react";
import { cn } from "@/lib/utils";

const PHONES = [
  { src: "/landing/phone-my-day.webp", name: "My Day", alt: "My Day on Android: the time, a daily verse and today's tasks" },
  { src: "/landing/phone-tasks.webp", name: "Tasks", alt: "The task list on Android, grouped by day" },
  { src: "/landing/phone-capture.webp", name: "Quick Capture", alt: "Quick Capture on Android, reading a date, a priority and a project from one line" },
];

/** Three real screens of the app. Pick one and it comes to the front. */
export function PhoneFan() {
  const [front, setFront] = useState(1);
  return (
    <div>
      <div className="relative mx-auto aspect-[1/1.02] w-full max-w-[34rem]">
        {PHONES.map((phone, i) => {
          // -1 left, 0 front, 1 right
          const side = ((i - front + 4) % 3) - 1;
          return (
            <m.button
              key={phone.name}
              type="button"
              tabIndex={-1}
              aria-hidden={side !== 0}
              aria-label={phone.name}
              onClick={() => setFront(i)}
              initial={false}
              animate={{ x: `${side * 56}%`, rotate: side * 7, scale: side ? 0.84 : 1 }}
              whileHover={side ? { y: -10 } : undefined}
              transition={{ type: "spring", stiffness: 200, damping: 24 }}
              style={{ zIndex: side ? 1 : 2, position: "absolute" }}
              className="spotlight inset-y-0 left-[27%] w-[46%] rounded-[9%/4.4%] bg-background shadow-[0_24px_50px_rgb(10_11_16/0.45)] outline-3 outline-ink"
            >
              <Image src={phone.src} width={560} height={1212} sizes="16rem" alt={phone.alt} className="size-full rounded-[inherit]" />
            </m.button>
          );
        })}
      </div>
      <div role="group" aria-label="Screen" className="mt-8 flex justify-center gap-1">
        {PHONES.map((phone, i) => (
          <button
            key={phone.name}
            type="button"
            aria-pressed={front === i}
            onClick={() => setFront(i)}
            className={cn(
              "spotlight spotlight-bright h-11 rounded-full px-4 text-sm font-medium transition-colors",
              front === i ? "bg-foreground text-ink" : "hover:bg-white/10",
            )}
          >
            {phone.name}
          </button>
        ))}
      </div>
    </div>
  );
}
