"use client";

import { useSyncExternalStore } from "react";

// One shared 30s clock, so every reminder badge flips from upcoming to rang without a reload.
const listeners = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) timer = (clearInterval(timer), undefined);
  };
}

/** The current time, refreshed every 30 seconds. */
export function useNow(): Date {
  const t = useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  );
  return new Date(t);
}
