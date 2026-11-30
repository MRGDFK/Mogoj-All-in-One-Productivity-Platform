"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive as ArchiveIcon, ArchiveRestore, Search } from "lucide-react";
import { useAreas } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import { api, getApiErrorMessage } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityIcon } from "@/components/shared/EntityIcon";

type Kind = "areas" | "projects";
interface Item {
  id: string;
  name: string;
  icon: string;
  color: string;
}

function useRestore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: Kind; id: string; name: string }) => api.patch(`/${kind}/${id}`, { status: "active" }),
    onSuccess: (_, { name }) => {
      queryClient.invalidateQueries({ queryKey: ["areas"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`Restored ${name}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err) || "Couldn't restore"),
  });
}

export default function ArchivePage() {
  const { data: areas, isLoading: areasLoading } = useAreas({ status: "archived" });
  const { data: projects, isLoading: projectsLoading } = useProjects({ status: "archived" });
  const [q, setQ] = useState("");

  const isLoading = areasLoading || projectsLoading;
  const isEmpty = !isLoading && !areas?.length && !projects?.length;
  const match = (i: Item) => i.name.toLowerCase().includes(q.trim().toLowerCase());

  return (
    <div>
      <PageHeader title="Archive" description="Archived areas and projects, searchable and restorable." />

      {isLoading ? (
        <Loader label="Loading archive…" />
      ) : isEmpty ? (
        <EmptyState icon={ArchiveIcon} title="Nothing archived yet" />
      ) : (
        <>
          <label className="glass spotlight mb-3 flex h-10 max-w-sm items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground focus-within:ring-1 focus-within:ring-ring">
            <Search className="h-4 w-4 shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search the archive"
              aria-label="Search the archive"
              className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Group title="Areas" kind="areas" items={(areas ?? []).filter(match)} searching={Boolean(q.trim())} />
            <Group title="Projects" kind="projects" items={(projects ?? []).filter(match)} searching={Boolean(q.trim())} />
          </div>
        </>
      )}
    </div>
  );
}

function Group({ title, kind, items, searching }: { title: string; kind: Kind; items: Item[]; searching: boolean }) {
  const restore = useRestore();
  return (
    <section className="glass rounded-2xl p-5">
      <h2 className="mb-2 text-xs font-medium text-muted-foreground">
        {title} {items.length > 0 && <span className="tabular-nums">· {items.length}</span>}
      </h2>
      {items.length > 0 ? (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="spotlight flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2 pl-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
            >
              <EntityIcon icon={item.icon} color={item.color} className="h-4 w-4 shrink-0" />
              <Link href={`/${kind}/${item.id}`} className="min-w-0 flex-1 truncate text-sm hover:underline">
                {item.name}
              </Link>
              <button
                type="button"
                onClick={() => restore.mutate({ kind, id: item.id, name: item.name })}
                disabled={restore.isPending && restore.variables?.id === item.id}
                className="spotlight inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium transition-colors duration-(--dur-fast) hover:border-white/20 disabled:opacity-50"
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
                Restore
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{searching ? "No matches." : `No archived ${title.toLowerCase()}.`}</p>
      )}
    </section>
  );
}
