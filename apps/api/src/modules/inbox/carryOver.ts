import type { InboxItem } from "@prisma/client";
import type { ProcessInboxItemInput } from "@mogoj/shared";

type TaskTarget = Extract<ProcessInboxItemInput, { target: "task" }>;
type Captured = Pick<InboxItem, "areaId" | "projectId" | "priority" | "dueDate" | "remindAt" | "recurrence">;

const pick = <T>(sent: T | undefined, captured: T): T => (sent !== undefined ? sent : captured);

/**
 * What a processed inbox item hands to its task: sent values win, null clears, anything left out
 * (older clients) keeps what was captured. Sending another area drops the captured project.
 * `projectAreaId` is the captured project's current area.
 */
export function carryOver(item: Captured, projectAreaId: string | null, input: TaskTarget) {
  const keepsProject = input.areaId === undefined || input.areaId === projectAreaId;
  return {
    areaId: pick(input.areaId, item.areaId),
    projectId: pick(input.projectId, keepsProject ? item.projectId : null),
    // undefined lets the task default apply
    priority: input.priority ?? item.priority ?? undefined,
    dueDate: pick(input.dueDate, item.dueDate),
    remindAt: pick(input.remindAt, item.remindAt),
    recurrence: pick<unknown>(input.recurrence, item.recurrence),
  };
}
