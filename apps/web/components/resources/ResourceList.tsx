"use client";

import type { Resource } from "@mogoj/shared";
import { FileText } from "lucide-react";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ResourceRow, ResourceRows } from "@/components/resources/ResourceRow";

export function ResourceList({ resources, isLoading }: { resources: Resource[] | undefined; isLoading: boolean }) {
  if (isLoading) return <Loader label="Loading resources…" />;

  if (!resources || resources.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No resources yet"
        description="Notes, PDFs, links, and images you save will show up here."
      />
    );
  }

  return (
    <ResourceRows>
      {resources.map((resource) => (
        <ResourceRow key={resource.id} resource={resource} />
      ))}
    </ResourceRows>
  );
}
