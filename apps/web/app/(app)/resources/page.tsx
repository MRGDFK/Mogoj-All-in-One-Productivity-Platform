"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { ResourceType } from "@mogoj/shared";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/shared/Button";
import { SummaryLine } from "@/components/shared/SummaryLine";
import { useResources } from "@/hooks/useResources";
import { ResourceList } from "@/components/resources/ResourceList";
import { NewResourceModal } from "@/components/resources/NewResourceModal";

const TYPES: [ResourceType, string, string][] = [
  ["note", "note", "notes"],
  ["link", "link", "links"],
  ["pdf", "PDF", "PDFs"],
  ["image", "image", "images"],
];

export default function ResourcesPage() {
  const [open, setOpen] = useState(false);
  const { data: resources, isLoading } = useResources({});
  const counts = TYPES.map(([type, one, many]) => {
    const n = resources?.filter((r) => r.type === type).length ?? 0;
    return n > 0 && { strong: n, text: n === 1 ? one : many };
  });

  return (
    <div>
      <PageHeader
        title="Resources"
        description={counts.some(Boolean) ? <SummaryLine parts={counts} /> : "Notes, PDFs, links, and images tied to your projects and areas."}
        actions={
          <Button size="lg" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>
              New<span className="max-sm:sr-only"> resource</span>
            </span>
          </Button>
        }
      />
      <ResourceList resources={resources} isLoading={isLoading} />
      <NewResourceModal open={open} onOpenChange={setOpen} />
    </div>
  );
}
