"use client";

import { Fragment } from "react";
import { FolderKanban } from "lucide-react";
import { useAreaDashboard } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import { useUIStore } from "@/store/useUIStore";
import { Section } from "@/components/dashboard/HQDashboard";
import { TaskRow, TaskRows } from "@/components/dashboard/TodayTasks";
import { ResourceRow, ResourceRows } from "@/components/resources/ResourceRow";
import { Badge } from "@/components/shared/Badge";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { Loader } from "@/components/shared/Loader";
import { PanelAction } from "@/components/shared/PanelAction";

interface AreaDashboardProps {
  areaId: string;
  onAddProject: () => void;
  onAddTask: () => void;
  onAddResource: () => void;
}

const Empty = ({ children }: { children: string }) => <p className="py-2 text-sm text-muted-foreground">{children}</p>;

export function AreaDashboard({ areaId, onAddProject, onAddTask, onAddResource }: AreaDashboardProps) {
  const { data, isLoading } = useAreaDashboard(areaId);
  // The dashboard's projects come without task counts; the projects list has them
  const { data: counted } = useProjects({ areaId });
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  const openProjectDetail = useUIStore((s) => s.openProjectDetail);

  if (isLoading || !data) return <Loader label="Loading area…" />;

  const openTasks = data.tasks.filter((t) => t.status !== "done");
  // What is left first; finished tasks stay listed under it
  const tasks = [...openTasks, ...data.tasks.filter((t) => t.status === "done")];

  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-3.5 @4xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title="Tasks" count={openTasks.length} action={<PanelAction onClick={onAddTask}>Add task</PanelAction>}>
          {tasks.length === 0 ? (
            <Empty>No tasks directly in this area yet.</Empty>
          ) : (
            <TaskRows>
              {tasks.map((task) => (
                <Fragment key={task.id}>
                  <TaskRow task={task} onOpen={() => openTaskDetail(task.id)} showDeadline />
                  {task.subtasks?.map((subtask) => (
                    <TaskRow key={subtask.id} task={subtask} onOpen={() => openTaskDetail(subtask.id)} showDeadline nested />
                  ))}
                </Fragment>
              ))}
            </TaskRows>
          )}
        </Section>

        <div className="grid min-w-0 gap-3.5">
          <Section title="Projects" count={data.projects.length} action={<PanelAction onClick={onAddProject}>Add project</PanelAction>}>
            {data.projects.length === 0 ? (
              <Empty>No projects in this area yet.</Empty>
            ) : (
              <ul className="row-lines -mx-3">
                {data.projects.map((project) => {
                  const withCounts = counted?.find((p) => p.id === project.id);
                  const total = withCounts?.totalTasks ?? 0;
                  return (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => openProjectDetail(project.id)}
                        className="list-row spotlight flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={project.color ? ({ "--row-accent": project.color } as React.CSSProperties) : undefined}
                      >
                        <span className="row-edge" aria-hidden />
                        <EntityIcon icon={project.icon} color={project.color} size={17} fallback={FolderKanban} />
                        <span className="row-nudge min-w-0 flex-1 truncate text-base">{project.name}</span>
                        {total > 0 && (
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {withCounts?.completedTasks ?? 0} of {total}
                          </span>
                        )}
                        {project.status !== "active" && (
                          <Badge variant="outline" className="shrink-0 capitalize">
                            {project.status.replace("_", " ")}
                          </Badge>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section title="Resources" count={data.resources.length} action={<PanelAction onClick={onAddResource}>Add resource</PanelAction>}>
            {data.resources.length === 0 ? (
              <Empty>No resources in this area yet.</Empty>
            ) : (
              <ResourceRows framed={false}>
                {data.resources.map((resource) => (
                  <ResourceRow key={resource.id} resource={resource} hidePlaces />
                ))}
              </ResourceRows>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
