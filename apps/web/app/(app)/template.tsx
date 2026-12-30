"use client";

import { m } from "motion/react";
import { EASE_SOFT } from "@/lib/motion";

// Re-mounts on every navigation: the new page settles in from slightly below. It starts part-visible,
// because fading up from nothing reads as a flash of black between pages.
// Safe for KanbanBoard because its DragOverlay is portaled to <body>.
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0.4, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_SOFT }}
    >
      {children}
    </m.div>
  );
}
