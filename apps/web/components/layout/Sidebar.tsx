"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { usePathname, useRouter } from "next/navigation";
import { m } from "motion/react";
import {
  Inbox,
  LayoutDashboard,
  ListTodo,
  FolderKanban,
  FileText,
  Archive,
  BookOpen,
  Compass,
  Settings,
  Sun,
  Plus,
  Search,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAreas } from "@/hooks/useAreas";
import { useUnprocessedInboxCount } from "@/hooks/useInbox";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { AreaSectionHeader } from "@/components/areas/AreaSectionHeader";
import { groupAreasBySection } from "@mogoj/shared";
import { MogojMark } from "@/components/layout/MogojMark";
import { SheetContent } from "@/components/shared/Sheet";
import { SPRING_GLIDE } from "@/lib/motion";
import { useUIStore } from "@/store/useUIStore";
import { useAuthContext } from "@/providers/AuthProvider";
import { useLogout } from "@/hooks/useAuth";
import { Avatar } from "@/components/shared/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/shared/DropdownMenu";
import { Tooltip } from "@/components/shared/Tooltip";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { formatShortcut, isMacPlatform, matchesShortcut, SIDEBAR_SHORTCUT } from "@/lib/shortcut";
import { CREATE_ACTIONS, runCreateAction } from "@/components/layout/createActions";

const NAV_ITEMS = [
  { href: "/", label: "HQ", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/areas", label: "Areas", icon: Compass },
  { href: "/resources", label: "Resources", icon: FileText },
  { href: "/archive", label: "Archive", icon: Archive },
  { href: "/logbook", label: "Logbook", icon: BookOpen },
];

/** Desktop widths. AppShell slides the page by the difference when the sidebar changes size. */
export const SIDEBAR_WIDTH = { open: 228, collapsed: 60 } as const;

// Every row starts its icon at the same x, which is also the middle of the collapsed strip, so icons never move.
const ROW =
  "spotlight relative flex h-8.5 w-full items-center gap-2.5 overflow-hidden rounded-lg px-3 max-lg:h-10.5 max-lg:gap-3 max-lg:px-3.5 text-sm font-medium outline-none transition-colors duration-(--dur-fast) ease-soft focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function NavLink({
  href,
  active,
  icon: Icon,
  leading,
  children,
  count,
  pillId,
  collapsed = false,
}: {
  pillId: string;
  href: string;
  active: boolean;
  icon?: LucideIcon;
  leading?: React.ReactNode;
  children: string;
  /** Waiting items: a number, or a dot on the icon when the sidebar is collapsed. */
  count?: number;
  collapsed?: boolean;
}) {
  return (
    <Tooltip label={count ? `${children}, ${count} to sort` : children} disabled={!collapsed}>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(ROW, active ? "text-brand-soft" : "text-muted-foreground hover:text-foreground")}
      >
        {active && (
          // One pill shared across all items: it glides to whichever link is active
          <m.span
            layoutId={pillId}
            className="absolute inset-0 rounded-lg bg-brand/[0.14] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
            transition={SPRING_GLIDE}
          />
        )}
        <span className="relative flex w-5 shrink-0 justify-center">
          {Icon ? <Icon className="h-4.5 w-4.5 max-lg:h-5 max-lg:w-5" strokeWidth={1.75} /> : leading}
          {!!count && (
            <span
              aria-hidden
              className={cn(
                "absolute -right-1 -top-1 h-2 w-2 rounded-full bg-brand transition-opacity duration-(--dur-base)",
                !collapsed && "opacity-0",
              )}
            />
          )}
        </span>
        <span className={cn("relative flex min-w-0 flex-1 items-center transition-opacity duration-(--dur-base)", collapsed && "opacity-0")}>
          <span className="min-w-0 flex-1 truncate">{children}</span>
          {!!count && <span className="text-xs tabular-nums text-muted-foreground">{count}</span>}
        </span>
      </Link>
    </Tooltip>
  );
}

/** Logo, and the button that shrinks the sidebar. Collapsed, the logo itself opens it again. */
function DesktopHeader({ collapsed }: { collapsed: boolean }) {
  const toggle = useUIStore((s) => s.toggleSidebarCollapsed);
  const keys = formatShortcut(SIDEBAR_SHORTCUT, isMacPlatform()).join(isMacPlatform() ? "" : "+");
  const label = collapsed ? "Open sidebar" : "Collapse sidebar";

  return (
    <div className="relative flex h-14 shrink-0 items-center overflow-hidden px-4.5">
      <span className={cn("flex items-center gap-2.5 transition-opacity duration-(--dur-base)", collapsed && "pointer-events-none")}>
        <MogojMark size={24} />
        <Link
          href="/"
          tabIndex={collapsed ? -1 : undefined}
          className={cn("text-base font-semibold tracking-tight transition-opacity duration-(--dur-base)", collapsed && "opacity-0")}
        >
          Mogoj
        </Link>
      </span>
      <Tooltip label={`${label} ${keys}`}>
        <button
          type="button"
          aria-label={label}
          aria-expanded={!collapsed}
          onClick={toggle}
          className={cn(
            "absolute flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition-[opacity,color,background-color] duration-(--dur-fast) hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            // Collapsed: sits over the logo and shows itself on hover or focus; a tap on the logo works too
            collapsed
              ? "left-3.5 bg-sidebar opacity-0 hover:opacity-100 focus-visible:opacity-100"
              : "right-2.5 hover:bg-white/[0.05]",
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-4.5 w-4.5" strokeWidth={1.75} /> : <PanelLeftClose className="h-4.5 w-4.5" strokeWidth={1.75} />}
        </button>
      </Tooltip>
    </div>
  );
}

function NewMenu({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="shrink-0 px-2 pb-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="New"
          className="spotlight flex h-8.5 w-full items-center gap-2.5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.05] px-3 text-sm font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] transition-colors duration-(--dur-fast) hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="-ml-px h-5 w-5 shrink-0 p-px" strokeWidth={1.75} />
          <span className={cn("transition-opacity duration-(--dur-base)", collapsed && "opacity-0")}>New</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={6} className="w-53">
          {CREATE_ACTIONS.map(({ key, label, icon: Icon }) => (
            <DropdownMenuItem key={key} onSelect={() => runCreateAction(key)} className="gap-2.5 rounded-lg py-2">
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Sidebar contents, shared by the desktop column and the mobile drawer. */
function SidebarNav({ pillId, mobile = false, collapsed = false }: { pillId: string; mobile?: boolean; collapsed?: boolean }) {
  const pathname = usePathname();
  const { data: areas } = useAreas({ status: "active" });
  const { data: unprocessedCount } = useUnprocessedInboxCount();
  const { user } = useAuthContext();
  const logout = useLogout();
  const router = useRouter();
  const ui = useUIStore.getState;
  const collapsedSections = useUIStore((s) => s.collapsedSections);
  const toggleSection = useUIStore((s) => s.toggleSection);
  const link = { pillId, collapsed };

  return (
    <>
      {mobile ? (
        <div className="flex h-16 shrink-0 items-center gap-3 px-6">
          <MogojMark size={26} />
          <Link href="/" className="text-lg font-semibold tracking-tight">
            Mogoj
          </Link>
        </div>
      ) : (
        <>
          <DesktopHeader collapsed={collapsed} />
          <NewMenu collapsed={collapsed} />
        </>
      )}

      <nav aria-label="Pages" className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-2 pb-3 max-lg:px-3.5 [scrollbar-width:none]">
        <div className="space-y-0.5">
          {mobile && (
            <button
              type="button"
              onClick={() => {
                ui().setSidebarOpen(false);
                requestAnimationFrame(() => ui().setPaletteOpen(true));
              }}
              className={cn(ROW, "text-muted-foreground hover:text-foreground")}
            >
              <Search className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              Search
            </button>
          )}
          <NavLink {...link} href="/my-day" active={pathname === "/my-day"} icon={Sun}>
            My Day
          </NavLink>
          <NavLink {...link} href="/inbox" active={pathname === "/inbox"} icon={Inbox} count={unprocessedCount}>
            Inbox
          </NavLink>
          {NAV_ITEMS.map((item) => (
            <NavLink {...link} key={item.href} href={item.href} active={pathname === item.href} icon={item.icon}>
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* No heading for an empty list (new accounts have no areas yet). The icon strip leaves areas out. */}
        {areas && areas.length > 0 && (
          <div
            inert={collapsed}
            className={cn("w-53 space-y-3 transition-opacity duration-(--dur-base)", collapsed && "opacity-0", mobile && "w-auto")}
          >
            {groupAreasBySection(areas).map((group) => {
              const key = group.key ?? "__other";
              const folded = group.label !== null && !!collapsedSections[key];
              return (
                <div key={key} className="space-y-0.5">
                  {group.label ? (
                    <AreaSectionHeader
                      label={group.label}
                      collapsed={folded}
                      onToggle={() => toggleSection(key)}
                      className="h-7 px-3 text-xs max-lg:h-8 max-lg:px-3.5"
                    />
                  ) : (
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground">Areas</p>
                  )}
                  {!folded &&
                    group.areas.map((area) => {
                      const href = `/areas/${area.id}`;
                      return (
                        <NavLink
                          pillId={pillId}
                          key={area.id}
                          href={href}
                          active={pathname === href}
                          leading={<EntityIcon icon={area.icon} color={area.color} size={17} />}
                        >
                          {area.name}
                        </NavLink>
                      );
                    })}
                </div>
              );
            })}
          </div>
        )}
      </nav>

      <div className="shrink-0 px-2 py-2 max-lg:px-3.5 max-lg:py-3">
        {mobile ? (
          <>
            <NavLink pillId={pillId} href="/settings" active={pathname === "/settings"} icon={Settings}>
              Settings
            </NavLink>
            {user && (
              <div className="mt-2 flex items-center gap-3 border-t border-border px-2.5 pt-3">
                <Avatar name={user.name} src={user.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <button
                  type="button"
                  aria-label="Log out"
                  onClick={() => logout.mutate(undefined, { onSuccess: () => router.push("/login") })}
                  className="touch-hit relative rounded-lg p-2 text-danger-text hover:bg-white/[0.05]"
                >
                  <LogOut className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>
            )}
          </>
        ) : (
          <AccountMenu collapsed={collapsed} />
        )}
      </div>
    </>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const open = useUIStore((s) => s.sidebarOpen);
  const setOpen = useUIStore((s) => s.setSidebarOpen);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);

  // Mod+\ shrinks and opens the desktop sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!matchesShortcut(e, SIDEBAR_SHORTCUT, isMacPlatform())) return;
      e.preventDefault();
      useUIStore.getState().toggleSidebarCollapsed();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close the drawer after navigating, and if the window grows into the desktop layout
  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onChange = () => desktop.matches && setOpen(false);
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [setOpen]);

  return (
    <>
      {/* The spacer jumps to the new width at once (one layout); only this small panel animates its width */}
      <div
        className="relative z-20 hidden h-full shrink-0 lg:block"
        style={{ width: collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.open }}
      >
        <aside
          className="flex h-full flex-col overflow-hidden border-r border-border bg-sidebar transition-[width] duration-(--dur-slow) ease-soft"
          style={{ width: collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.open }}
        >
          <SidebarNav pillId="sidebar-active-pill" collapsed={collapsed} />
        </aside>
      </div>
      <SheetContent
        open={open}
        onOpenChange={setOpen}
        side="right"
        className="max-w-[min(18rem,85vw)] pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]"
      >
        <Dialog.Title className="sr-only">More</Dialog.Title>
        <SidebarNav pillId="drawer-active-pill" mobile />
      </SheetContent>
    </>
  );
}
