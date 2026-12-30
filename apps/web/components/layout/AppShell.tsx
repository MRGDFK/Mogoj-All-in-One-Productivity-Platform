"use client";

import { useLayoutEffect, useRef } from "react";
import { m } from "motion/react";
import { MotionProvider } from "@/providers/MotionProvider";
import { Sidebar, SIDEBAR_WIDTH } from "@/components/layout/Sidebar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { TaskDetailPanel } from "@/components/tasks/TaskDetailPanel";
import { ProjectDetailSheet } from "@/components/projects/ProjectDetailSheet";
import { ResourceDetailSheet } from "@/components/resources/ResourceDetailSheet";
import { QuickCaptureDialog } from "@/components/layout/QuickCaptureDialog";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { GlobalCreateDialogs } from "@/components/layout/createActions";
import { VerifyEmailBanner } from "@/components/layout/VerifyEmailBanner";
import { WebReminders } from "@/components/layout/WebReminders";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { useUIStore } from "@/store/useUIStore";

/**
 * When the sidebar changes size the page takes its new width at once and slides from where it was,
 * so the browser lays the page out once instead of on every frame.
 */
function useSidebarSlide() {
  const ref = useRef<HTMLElement>(null);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const before = useRef(collapsed);
  useLayoutEffect(() => {
    if (before.current === collapsed) return;
    before.current = collapsed;
    if (!window.matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches) return;
    const gap = SIDEBAR_WIDTH.open - SIDEBAR_WIDTH.collapsed;
    ref.current?.animate([{ transform: `translateX(${collapsed ? gap : -gap}px)` }, { transform: "none" }], {
      duration: 320, // --dur-slow
      easing: "cubic-bezier(0.22, 1, 0.36, 1)", // --ease-soft
    });
  }, [collapsed]);
  return ref;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const main = useSidebarSlide();
  const paletteOpen = useUIStore((s) => s.paletteOpen);
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen);

  return (
    <MotionProvider>
      <div className="flex h-dvh overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <Sidebar />
        {/* layoutScroll: rows that animate into place (`layout`) allow for this element's scrolling */}
        <m.main
          ref={main}
          layoutScroll
          className="min-w-0 flex-1 overflow-y-auto px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-6 lg:pb-8 lg:pt-5 xl:px-8"
        >
          <div className="mx-auto max-w-[110rem]">
            <VerifyEmailBanner />
            {children}
          </div>
        </m.main>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
        <TaskDetailPanel />
        <ProjectDetailSheet />
        <ResourceDetailSheet />
        <QuickCaptureDialog />
        <WebReminders />
        <GlobalCreateDialogs />
        <MobileTabBar />
        <OnboardingTour />
      </div>
    </MotionProvider>
  );
}
