"use client";

import { Search } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import { formatShortcut, isMacPlatform } from "@/lib/shortcut";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: React.ReactNode;
  /** One line under the title: what the page is, or a live summary (see SummaryLine). */
  description?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/** A quiet header control; the page's one main action is a blue <Button size="lg">. */
export const HEADER_CONTROL =
  "spotlight flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 max-lg:h-11 max-lg:rounded-xl text-sm font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] outline-none transition-[background-color,border-color,scale] duration-(--dur-fast) ease-soft hover:border-white/[0.16] hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]";

export function Kbd({ keys }: { keys: string[] }) {
  return <kbd className="font-sans text-xs text-muted-foreground pointer-coarse:hidden">{keys.join(isMacPlatform() ? "" : "+")}</kbd>;
}

function SearchButton() {
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen);
  return (
    <button type="button" aria-label="Search" onClick={() => setPaletteOpen(true)} className={cn(HEADER_CONTROL, "max-lg:w-11 max-lg:px-0")}>
      <Search className="h-4.5 w-4.5 max-lg:h-5 max-lg:w-5" strokeWidth={1.75} />
      <span className="max-lg:hidden">Search</span>
      <span className="flex max-lg:hidden">
        <Kbd keys={formatShortcut({ code: "KeyK", mod: true, shift: false, alt: false }, isMacPlatform())} />
      </span>
    </button>
  );
}

export function PageHeader({ title, description, icon, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("pb-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <div className="flex min-w-0 flex-auto items-center gap-3">
          {icon}
          <h1 className="min-w-0 flex-auto text-[1.625rem] font-semibold leading-tight tracking-[-0.02em] text-balance lg:text-2xl">{title}</h1>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <SearchButton />
          {actions}
        </div>
      </div>
      {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
    </header>
  );
}
