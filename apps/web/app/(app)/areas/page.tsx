"use client";

import { useState } from "react";
import { Compass, LayoutGrid, List, Plus } from "lucide-react";
import { createAreaSchema, sectionNames, type Area } from "@mogoj/shared";
import { useAreas, useCreateArea } from "@/hooks/useAreas";
import { summarizeAreas } from "@/lib/areaMetrics";
import { SummaryLine, type SummaryPart } from "@/components/shared/SummaryLine";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { AnimatedViewSwitch } from "@/components/shared/AnimatedViewSwitch";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { AreaList } from "@/components/areas/AreaList";
import { getApiErrorMessage } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/shared/Button";
import { Modal } from "@/components/shared/Modal";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { Textarea } from "@/components/shared/Textarea";
import { AreaGrid } from "@/components/areas/AreaGrid";
import { IconPicker } from "@/components/shared/IconPicker";
import { ICON_COLORS } from "@/lib/iconRegistry";
import { AreaSectionGroups } from "@/components/areas/AreaSectionGroups";
import { SectionCombobox } from "@/components/areas/SectionCombobox";

type ViewMode = "card" | "list";
const VIEW_OPTIONS = [
  { value: "card" as const, label: "Cards", icon: LayoutGrid },
  { value: "list" as const, label: "List", icon: List },
];

/** "3 areas, 5 projects, 12 of 30 tasks done, Work is busiest with 9 open" */
function areaSummary(areas: Area[]): (SummaryPart | false)[] {
  const m = summarizeAreas(areas);
  const total = m.openTasks + m.doneTasks;
  return [
    { strong: m.areas, text: m.areas === 1 ? "area" : "areas" },
    { strong: m.projects, text: m.projects === 1 ? "project" : "projects" },
    total > 0 && { strong: `${m.doneTasks} of ${total}`, text: total === 1 ? "task done" : "tasks done" },
    // With one area there is nothing to compare
    m.areas > 1 && m.busiest !== null && { strong: m.busiest.name, text: `is busiest with ${m.busiest.openTasks} open` },
  ];
}

export default function AreasPage() {
  const { data: areas, isLoading } = useAreas({ status: "active" });
  const [view, setView] = useState<ViewMode>("card");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("Folder");
  const [color, setColor] = useState<string>(ICON_COLORS[0]!);
  const [section, setSection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const createArea = useCreateArea();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = createAreaSchema.safeParse({
      name,
      description: description || undefined,
      icon,
      color,
      section,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    try {
      await createArea.mutateAsync(parsed.data);
      setName("");
      setDescription("");
      setIcon("Folder");
      setColor(ICON_COLORS[0]!);
      setSection(null);
      setOpen(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Areas"
        description={areas?.length ? <SummaryLine parts={areaSummary(areas)} /> : "Ongoing domains of your life and work."}
        actions={
          <Button size="lg" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            New area
          </Button>
        }
      />

      {isLoading ? (
        <Loader label="Loading areas…" />
      ) : !areas || areas.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No areas yet"
          description="Areas are the ongoing domains of your life — Personal, Work, Health. Create your first one."
        />
      ) : (
        <>
          <div className="mb-3.5">
            <ViewToggle value={view} onChange={setView} options={VIEW_OPTIONS} />
          </div>
          <AnimatedViewSwitch index={VIEW_OPTIONS.findIndex((o) => o.value === view)}>
            {[
              <AreaSectionGroups key="card" areas={areas}>
                {(group) => <AreaGrid areas={group} />}
              </AreaSectionGroups>,
              <AreaSectionGroups key="list" areas={areas}>
                {(group) => <AreaList areas={group} />}
              </AreaSectionGroups>,
            ]}
          </AnimatedViewSwitch>
        </>
      )}

      <Modal open={open} onOpenChange={setOpen} title="New area">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="area-name">Name</Label>
            <div className="flex items-center gap-2">
              <IconPicker
                icon={icon}
                color={color}
                onChange={(next) => {
                  if (next.icon !== undefined) setIcon(next.icon);
                  if (next.color !== undefined) setColor(next.color);
                }}
              />
              <Input
                id="area-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="flex-1"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="area-section">Section (optional)</Label>
            <SectionCombobox id="area-section" value={section} sections={sectionNames(areas ?? [])} onChange={setSection} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="area-description">Description (optional)</Label>
            <Textarea
              id="area-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-danger-text">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createArea.isPending}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
