"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, LogOut, Settings } from "lucide-react";
import { useAuthContext } from "@/providers/AuthProvider";
import { useLogout } from "@/hooks/useAuth";
import { Avatar } from "@/components/shared/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shared/DropdownMenu";
import { cn } from "@/lib/utils";

/** Bottom of the desktop sidebar: who is signed in, Settings and Log out. */
export function AccountMenu({ collapsed }: { collapsed: boolean }) {
  const { user } = useAuthContext();
  const logout = useLogout();
  const router = useRouter();
  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="spotlight flex h-10 w-full items-center gap-2.5 overflow-hidden rounded-lg pl-2 pr-3 text-left transition-colors duration-(--dur-fast) hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Avatar name={user.name} src={user.avatar} className="h-7 w-7" />
        <span className={cn("flex min-w-0 flex-1 items-center gap-2 transition-opacity duration-(--dur-base)", collapsed && "opacity-0")}>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{user.name}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-60">
        <div className="px-2 pb-2 pt-1.5">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <DropdownMenuItem asChild className="gap-2.5 rounded-lg py-2">
          <Link href="/settings">
            <Settings className="h-4 w-4" strokeWidth={1.75} />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => logout.mutate(undefined, { onSuccess: () => router.push("/login") })}
          className="gap-2.5 rounded-lg py-2 text-danger-text focus:text-danger-text"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
