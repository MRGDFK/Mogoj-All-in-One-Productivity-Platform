"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import type { Resource } from "@mogoj/shared";
import { useDeleteResource } from "@/hooks/useResources";
import { getApiErrorMessage } from "@/lib/api";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { ResourceRow, ResourceRows } from "@/components/resources/ResourceRow";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

interface ProjectResourcesProps {
  resources: Resource[];
}

export function ProjectResources({ resources }: ProjectResourcesProps) {
  const [resourceToDelete, setResourceToDelete] = useState<Resource | null>(null);
  const deleteResource = useDeleteResource();

  async function handleConfirmDelete() {
    if (!resourceToDelete) return;
    try {
      await deleteResource.mutateAsync(resourceToDelete.id);
      toast.success("Resource deleted");
      setResourceToDelete(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  }

  if (!resources || resources.length === 0) {
    return <EmptyState icon={FileText} title="No resources yet" description="Add resources to this project" />;
  }

  return (
    <>
      <ResourceRows>
        {resources.map((resource) => (
          <ResourceRow key={resource.id} resource={resource} hidePlaces onDelete={() => setResourceToDelete(resource)} />
        ))}
      </ResourceRows>

      <ConfirmDialog
        open={resourceToDelete !== null}
        onOpenChange={(open) => !open && setResourceToDelete(null)}
        title="Delete this resource?"
        description="This permanently deletes the resource."
        confirmLabel="Delete"
        destructive
        isLoading={deleteResource.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
