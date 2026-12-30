import { cn } from "@/lib/utils";

/** The quiet blue text action at the right of a panel heading ("Add task", "See all"). */
export const PANEL_ACTION =
  "-mr-2 flex h-7.5 max-lg:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium text-brand outline-none transition-colors duration-(--dur-fast) hover:bg-brand/[0.1] focus-visible:ring-2 focus-visible:ring-ring";

export function PanelAction({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn(PANEL_ACTION, className)} {...props} />;
}
