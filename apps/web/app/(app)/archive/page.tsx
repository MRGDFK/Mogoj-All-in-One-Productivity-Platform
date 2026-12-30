"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive as ArchiveIcon, ArchiveRestore } from "lucide-react";
import { useAreas } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import { api, getApiErrorMessage } from "@/lib/api";
import { Section } from "@/components/dashboard/HQDashboard";
import { PanelAction } from "@/components/shared/PanelAction";
import { PanelSearch } from "@/components/shared/PanelSearch";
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
      <PageHeader title="Archive" description="Finished areas and projects. Restore one to bring it back." />

      {isLoading ? (
        <Loader label="Loading archive…" />
      ) : isEmpty ? (
        <EmptyState icon={ArchiveIcon} title="Nothing archived yet" />
      ) : (
        <>
          <div className="glass mb-3.5 overflow-hidden rounded-xl">
            <PanelSearch value={q} onChange={setQ} label="Search the archive" className="border-b-0" />
          </div>
          <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-2">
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
    <Section title={title} count={items.length}>
      {items.length > 0 ? (
        <ul className="row-lines -mx-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="list-row spotlight flex min-h-10 items-center gap-3 rounded-lg px-3 py-1"
              style={{ "--row-accent": item.color } as React.CSSProperties}
            >
              <span className="row-edge" aria-hidden />
              <EntityIcon icon={item.icon} color={item.color} size={17} />
              <Link
                href={`/${kind}/${item.id}`}
                className="min-w-0 flex-1 rounded-md outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                <span className="row-nudge block truncate text-base">{item.name}</span>
              </Link>
              <PanelAction
                onClick={() => restore.mutate({ kind, id: item.id, name: item.name })}
                disabled={restore.isPending && restore.variables?.id === item.id}
                aria-label={`Restore ${item.name}`}
                className="relative z-10 disabled:opacity-50"
              >
                <ArchiveRestore className="h-4 w-4" />
                Restore
              </PanelAction>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-2 text-sm text-muted-foreground">{searching ? "No matches." : `No archived ${title.toLowerCase()}.`}</p>
      )}
    </Section>
  );
}
