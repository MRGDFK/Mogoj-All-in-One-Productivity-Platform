// Offline outbox: every capture and every "process" is queued locally first and
// replayed in order. Pure logic only (storage and network are injected) so it
// runs under node:test. Retries are safe because POST /inbox is idempotent on
// clientId and POST /inbox/:id/process is retry-safe (Phase 1).
import {
  createInboxItemSchema,
  createProjectSchema,
  createResourceSchema,
  createTaskSchema,
  processInboxItemSchema,
  updateProjectSchema,
  updateTaskSchema,
  type CreateInboxItemInput,
  type InboxItem,
  type InboxType,
  type Priority,
  type ProcessInboxItemInput,
  type Project,
  type Recurrence,
  type Task,
  type TipTapDocument,
} from "@mogoj/shared";
import { ApiRequestError } from "./apiClient";

interface OpBase {
  id: string;
  createdAt: number;
  attempts: number;
  nextAttemptAt: number;
  error?: string;
  /** HTTP status of the last failure (409 = changed elsewhere). */
  status?: number;
  /** Rejected by the server (4xx): kept for the user to retry or discard. */
  failed?: boolean;
}

/** What Quick Capture read from the text, as JSON (dates are ISO strings). */
export interface CapturedDetails {
  areaId?: string | null;
  projectId?: string | null;
  priority?: Priority | null;
  dueDate?: string | null;
  remindAt?: string | null;
  recurrence?: Recurrence | null;
}

export interface CaptureOp extends OpBase {
  /** Same as input.clientId: one op per capture. */
  kind: "capture";
  input: { title: string; clientId: string; type?: InboxType; body?: TipTapDocument } & CapturedDetails;
}

/** Which inbox item: the server id, or the clientId of a capture that may not have synced yet. */
export interface ItemRef {
  itemId?: string;
  clientId?: string;
}

export interface ProcessOp extends OpBase {
  kind: "process";
  ref: ItemRef;
  title: string;
  input: ProcessInboxItemInput;
}

/** The task fields the phone can edit. dueDate is a noon-UTC ISO string, or null to clear. */
export interface TaskPatch {
  title?: string;
  status?: Task["status"];
  priority?: Task["priority"];
  dueDate?: string | null;
  recurrence?: Recurrence | null;
  /** Exact reminder time (ISO), or null to clear */
  remindAt?: string | null;
  /** Where it lives; the server takes the area from the project when there is one. */
  projectId?: string | null;
  areaId?: string | null;
  description?: TipTapDocument | null;
}

export interface TaskPatchOp extends OpBase {
  kind: "taskPatch";
  taskId: string;
  title: string;
  patch: TaskPatch;
  /** The task version this edit was made on; sent as ifUpdatedAt so a newer web edit isn't overwritten. */
  baseUpdatedAt: string;
}

/** The project fields the phone can edit. Dates are noon-UTC ISO strings, or null to clear. */
export interface ProjectPatch {
  name?: string;
  areaId?: string;
  description?: string | null;
  color?: string;
  icon?: string;
  status?: Project["status"];
  priority?: Priority;
  startDate?: string | null;
  endDate?: string | null;
}

/** No version check, unlike tasks: the API keeps the last write. */
export interface ProjectPatchOp extends OpBase {
  kind: "projectPatch";
  projectId: string;
  title: string;
  patch: ProjectPatch;
}

export interface DeleteOp extends OpBase {
  kind: "delete";
  entity: "task" | "project";
  targetId: string;
  title: string;
}

export type Entity = "task" | "project" | "resource";

/** A task/project/resource made from the phone's create forms; input carries the clientId (retry-safe POST). */
export interface CreateOp extends OpBase {
  kind: "create";
  entity: Entity;
  title: string;
  input: Record<string, unknown> & { clientId: string };
}

export type Op = CaptureOp | ProcessOp | TaskPatchOp | ProjectPatchOp | DeleteOp | CreateOp;

export const CREATE_PATH: Record<Entity, string> = { task: "/tasks", project: "/projects", resource: "/resources" };

export interface CreateFields {
  title: string;
  areaId?: string;
  projectId?: string;
  priority?: Task["priority"];
  /** Noon-UTC ISO string (deadline.ts): a task's due date, a project's end date. */
  dueDate?: string | null;
  /** Resources: note or link (pdf/image need an upload, web only). */
  type?: "note" | "link";
  url?: string;
  /** Projects only. */
  icon?: string;
  color?: string;
}

const SCHEMAS = { task: createTaskSchema, project: createProjectSchema, resource: createResourceSchema };

/**
 * Create-form fields → request body, with friendly messages first and the shared schema as the
 * final check (so the phone never queues something the API would reject for shape).
 */
export function buildCreate(entity: Entity, f: CreateFields): { input: Record<string, unknown> } | { error: string } {
  const title = f.title.trim();
  if (!title) return { error: "Give it a title" };
  const priority = f.priority ?? "medium";
  let input: Record<string, unknown>;
  if (entity === "project") {
    if (!f.areaId) return { error: "Choose an area" };
    input = { name: title, areaId: f.areaId, priority, ...(f.icon && { icon: f.icon }), ...(f.color && { color: f.color }), ...(f.dueDate && { endDate: f.dueDate }) };
  } else if (entity === "task") {
    // Area and project are optional: a task with neither is a quick task
    const home = f.projectId ? { projectId: f.projectId } : f.areaId ? { areaId: f.areaId } : {};
    input = { title, priority, ...home, ...(f.dueDate && { dueDate: f.dueDate }) };
  } else {
    const type = f.type ?? "note";
    const url = f.url?.trim();
    if (type === "link" && !(url && /^https?:\/\/[^\s.]+\.\S+$/i.test(url))) return { error: "Add a link (https://…)" };
    input = {
      title,
      type,
      ...(type === "link" && { url }),
      projectIds: f.projectId ? [f.projectId] : [],
      areaIds: f.projectId || !f.areaId ? [] : [f.areaId],
    };
  }
  return SCHEMAS[entity].safeParse(input).success ? { input } : { error: "Check the details and try again" };
}

export function newCreateOp(entity: Entity, input: Record<string, unknown>, clientId: string, now: number): CreateOp {
  return {
    id: clientId,
    kind: "create",
    entity,
    title: String(input.title ?? input.name ?? ""),
    input: { ...input, clientId },
    createdAt: now,
    attempts: 0,
    nextAttemptAt: now,
  };
}

export interface PendingCreate {
  key: string;
  title: string;
  sync: "pending" | "failed";
  error?: string;
  opId: string;
  input: CreateOp["input"];
}

/** Unsynced creates of one kind (newest first) to show at the top of a list, until the server returns their clientId. */
export function pendingCreates(queue: Op[], entity: Entity, serverClientIds: Set<string>): PendingCreate[] {
  return queue
    .filter((o): o is CreateOp => o.kind === "create" && o.entity === entity && !serverClientIds.has(o.id))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((o) => ({ key: o.id, title: o.title, sync: o.failed ? "failed" : "pending", ...(o.error && { error: o.error }), opId: o.id, input: o.input }));
}

export interface Rebase {
  taskId: string;
  from: string;
  to: string;
  /** Set when a task made on the phone got its server id: work queued under its clientId moves to it. */
  id?: string;
}

export function newTaskPatchOp(
  task: Pick<Task, "id" | "title" | "updatedAt">,
  patch: TaskPatch,
  id: string,
  now: number,
): TaskPatchOp {
  if (!Object.keys(patch).length) throw new Error("Nothing to save");
  updateTaskSchema.parse(patch);
  return {
    id,
    kind: "taskPatch",
    taskId: task.id,
    title: task.title,
    patch,
    baseUpdatedAt: task.updatedAt,
    createdAt: now,
    attempts: 0,
    nextAttemptAt: now,
  };
}

export function newProjectPatchOp(project: Pick<Project, "id" | "name">, patch: ProjectPatch, id: string, now: number): ProjectPatchOp {
  if (!Object.keys(patch).length) throw new Error("Nothing to save");
  updateProjectSchema.parse(patch);
  return { id, kind: "projectPatch", projectId: project.id, title: project.name, patch, createdAt: now, attempts: 0, nextAttemptAt: now };
}

export function newDeleteOp(entity: DeleteOp["entity"], target: { id: string; title: string }, id: string, now: number): DeleteOp {
  return { id, kind: "delete", entity, targetId: target.id, title: target.title, createdAt: now, attempts: 0, nextAttemptAt: now };
}

/** Queues a task edit. Autosave makes many small ones: an edit still waiting for the same task takes the new values. */
export function addTaskPatch(queue: Op[], op: TaskPatchOp, sending: boolean): Op[] {
  const last = queue.findLastIndex((o) => (o.kind === "taskPatch" && o.taskId === op.taskId) || (o.kind === "delete" && o.targetId === op.taskId));
  const waiting = queue[last];
  if (sending || waiting?.kind !== "taskPatch" || waiting.failed) return [...queue, op];
  return queue.map((o, i) => (i === last ? { ...waiting, patch: { ...waiting.patch, ...op.patch } } : o));
}

// Our own writes move a task from one version to the next; edits made on the
// old version follow along instead of conflicting with ourselves.
function rebaseOne(op: Op, rebases: Rebase[]): Op {
  let next = op;
  for (const r of rebases) {
    if (next.kind === "taskPatch" && next.taskId === r.taskId && next.baseUpdatedAt === r.from) {
      next = { ...next, taskId: r.id ?? r.taskId, baseUpdatedAt: r.to };
    } else if (r.id && next.kind === "delete" && next.targetId === r.taskId) {
      next = { ...next, targetId: r.id };
    } else if (r.id && next.kind === "create" && next.input.parentTaskId === r.taskId) {
      next = { ...next, input: { ...next.input, parentTaskId: r.id } };
    }
  }
  return next;
}

export function applyRebases(queue: Op[], rebases: Rebase[]): Op[] {
  if (!rebases.length) return queue;
  return queue.map((o) => rebaseOne(o, rebases));
}

/** The task this op needs on the server first, when it was queued under a clientId. */
const neededTask = (op: Op): unknown =>
  op.kind === "taskPatch" ? op.taskId : op.kind === "delete" ? op.targetId : op.kind === "create" ? op.input.parentTaskId : undefined;

/** "Keep mine": retry a failed edit on top of the server's current version. */
export function rebaseOp(queue: Op[], id: string, baseUpdatedAt: string, now: number): Op[] {
  return queue.map((o) =>
    o.id === id && o.kind === "taskPatch"
      ? { ...o, baseUpdatedAt, failed: undefined, status: undefined, error: undefined, attempts: 0, nextAttemptAt: now }
      : o,
  );
}

export interface TaskRow {
  key: string;
  /** What the phone shows: the server's task with pending edits applied. */
  task: Task;
  /** The version edits are based on. */
  base: Task;
  sync: "synced" | "pending" | "failed";
  error?: string;
  status?: number;
  opId?: string;
}

/** Fields a pending edit replaces. The embedded project and area names belong to the old place, so a move drops them. */
function patchTask(task: Task, patch: TaskPatch): Task {
  const next = { ...task, ...patch } as Task;
  if (patch.projectId !== undefined && patch.projectId !== task.projectId) delete next.project;
  if (patch.areaId !== undefined && patch.areaId !== task.areaId) delete next.area;
  return next;
}

/** Tasks as the phone shows them: pending edits applied in order; a failed edit shows the server version plus its error. */
export function applyTaskEdits(tasks: Task[], queue: Op[]): TaskRow[] {
  const edits = queue.filter((o): o is TaskPatchOp => o.kind === "taskPatch");
  const deletes = queue.filter((o): o is DeleteOp => o.kind === "delete");
  const gone = (t: Task) =>
    deletes.some((d) => !d.failed && (d.entity === "task" ? d.targetId === t.id : d.targetId === t.projectId));
  return tasks
    .filter((t) => !gone(t))
    .map((task) => {
      const mine = edits.filter((e) => e.taskId === task.id);
      const failed = mine.find((e) => e.failed) ?? deletes.find((d) => d.failed && d.entity === "task" && d.targetId === task.id);
      const pending = mine.filter((e) => !e.failed);
      const patched = pending.reduce((t, e) => patchTask(t, e.patch), task);
      const row = { key: task.id, task: patched, base: task };
      if (failed) return { ...row, sync: "failed", error: failed.error, status: failed.status, opId: failed.id };
      return { ...row, sync: pending.length ? "pending" : "synced" };
    });
}

/** A task made on the phone, as a task: its id is the clientId until the server gives it one. */
function createdTask(op: CreateOp): Task {
  return {
    projectId: null,
    areaId: null,
    parentTaskId: null,
    description: null,
    status: "todo",
    priority: "medium",
    dueDate: null,
    startDate: null,
    tags: [],
    recurrence: null,
    remindAt: null,
    subtasks: [],
    ...op.input,
    id: op.id,
    createdAt: new Date(op.createdAt).toISOString(),
    updatedAt: "",
  } as unknown as Task;
}

/** Every task list on the phone starts here: tasks made on the phone first, then the server's, subtasks included. */
export function taskRows(tasks: Task[], queue: Op[]): TaskRow[] {
  const known = new Set(tasks.flatMap((t) => [t, ...(t.subtasks ?? [])]).map((t) => (t as { clientId?: string | null }).clientId));
  const creates = queue.filter((o): o is CreateOp => o.kind === "create" && o.entity === "task" && !known.has(o.id));
  const subtasksOf = (t: Task) => [
    ...applyTaskEdits(t.subtasks ?? [], queue).map((r) => r.task),
    ...applyTaskEdits(creates.filter((o) => o.input.parentTaskId === t.id).map(createdTask), queue).map((r) => r.task),
  ];
  const made = creates.filter((o) => !o.input.parentTaskId).sort((a, b) => b.createdAt - a.createdAt);
  const mine = applyTaskEdits(made.map(createdTask), queue).map((row): TaskRow => {
    const op = made.find((o) => o.id === row.key)!;
    return op.failed ? { ...row, sync: "failed", error: op.error, status: undefined, opId: op.id } : row.sync === "failed" ? row : { ...row, sync: "pending" };
  });
  return [...mine, ...applyTaskEdits(tasks, queue)].map((row) => ({ ...row, task: { ...row.task, subtasks: subtasksOf(row.task) } }));
}

/** By server id, or by the clientId a screen opened it with before it synced. */
export const findRow = (rows: TaskRow[], id: string): TaskRow | undefined =>
  rows.find((r) => r.task.id === id || (r.task as { clientId?: string | null }).clientId === id);

/** Projects as the phone shows them: pending edits applied, deleted ones gone. */
export function applyProjectEdits<P extends { id: string }>(projects: P[], queue: Op[]): P[] {
  const edits = queue.filter((o): o is ProjectPatchOp => o.kind === "projectPatch" && !o.failed);
  const gone = new Set(queue.flatMap((o) => (o.kind === "delete" && o.entity === "project" && !o.failed ? [o.targetId] : [])));
  return projects.filter((p) => !gone.has(p.id)).map((p) => edits.filter((e) => e.projectId === p.id).reduce((x, e) => ({ ...x, ...e.patch }), p));
}

export function newCaptureOp(item: Partial<CreateInboxItemInput> & { title: string }, clientId: string, now: number): CaptureOp {
  // As JSON right away: the queue is stored as text, and the phone has no attachments.
  const input = JSON.parse(
    JSON.stringify({ ...item, title: item.title.trim(), clientId, attachments: undefined }),
  ) as CaptureOp["input"];
  createInboxItemSchema.parse(input); // same rules as the API: 1–300 chars, UUID clientId
  return { id: clientId, kind: "capture", input, createdAt: now, attempts: 0, nextAttemptAt: now };
}

export function newProcessOp(ref: ItemRef, title: string, input: ProcessInboxItemInput, id: string, now: number): ProcessOp {
  processInboxItemSchema.parse(input);
  return { id, kind: "process", ref, title, input, createdAt: now, attempts: 0, nextAttemptAt: now };
}

type Target = ProcessInboxItemInput["target"];

/** Same rules as the web Process modal: a project needs an area; a task or resource may have neither (project wins). */
export function buildProcessInput(
  target: Target,
  areaId: string,
  projectId: string,
  captured: CapturedDetails = {},
): { input: ProcessInboxItemInput } | { error: string } {
  if (target === "discard") return { input: { target } };
  if (target === "project") {
    return areaId ? { input: { target, areaId } } : { error: "Choose an area for the new project" };
  }
  if (projectId) return { input: { target, projectId } };
  // Left out, the server keeps the captured place; null says the user removed it.
  if (target === "task" && (captured.areaId || captured.projectId)) {
    return { input: { target, areaId: areaId || null, projectId: null } };
  }
  if (areaId) return { input: { target, areaId } };
  return { input: { target } };
}

/** Offline, auth hiccups, rate limits and server errors retry; other 4xx won't succeed by retrying. */
export function classifyFailure(err: unknown): "retry" | "fail" {
  if (!(err instanceof ApiRequestError)) return "retry";
  const s = err.status;
  return s === 0 || s === 401 || s === 408 || s === 429 || s >= 500 ? "retry" : "fail";
}

export function backoffMs(attempts: number): number {
  return Math.min(1000 * 2 ** attempts, 60_000);
}

/**
 * Replays the queue in order. Stops at the first retryable failure (usually
 * offline) so later ops never overtake earlier ones; permanent failures are
 * marked and skipped. `send` returns the server item id for a capture (handed
 * to a process op queued behind it), the new updatedAt for a task edit, and
 * both for a new task (later work on that task is rebased onto them).
 */
export async function flushQueue(
  queue: Op[],
  send: (op: Op) => Promise<string | { id: string; updatedAt: string } | void>,
  now: number,
): Promise<{ queue: Op[]; sent: string[]; rebases: Rebase[] }> {
  const remaining: Op[] = [];
  const sent: string[] = [];
  const rebases: Rebase[] = [];
  const serverIds = new Map<string, string>();
  const failedCreates = new Set(queue.filter((o) => o.kind === "create" && o.failed).map((o) => o.id));
  const failedCaptures = new Set(queue.filter((o) => o.kind === "capture" && o.failed).map((o) => o.id));
  let blocked = false;

  for (const queued of queue) {
    let op = queued;
    if (op.kind === "process" && !op.ref.itemId && op.ref.clientId && serverIds.has(op.ref.clientId)) {
      op = { ...op, ref: { ...op.ref, itemId: serverIds.get(op.ref.clientId) } };
    }
    op = rebaseOne(op, rebases);
    if (blocked || op.failed) {
      remaining.push(op);
      continue;
    }
    if (op.kind === "process" && !op.ref.itemId && op.ref.clientId && failedCaptures.has(op.ref.clientId)) {
      remaining.push({ ...op, failed: true, error: "Its capture couldn't sync, so it can't be processed yet" });
      continue;
    }
    if (failedCreates.has(neededTask(op) as string)) {
      remaining.push({ ...op, failed: true, error: "Its task couldn't be saved, so this can't be either" });
      continue;
    }
    if (op.nextAttemptAt > now) {
      remaining.push(op);
      blocked = true;
      continue;
    }
    try {
      const result = await send(op);
      if (op.kind === "capture" && typeof result === "string") serverIds.set(op.input.clientId, result);
      if (op.kind === "taskPatch" && typeof result === "string") rebases.push({ taskId: op.taskId, from: op.baseUpdatedAt, to: result });
      if (op.kind === "create" && typeof result === "object") rebases.push({ taskId: op.id, from: "", to: result.updatedAt, id: result.id });
      sent.push(op.id);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      const status = err instanceof ApiRequestError ? err.status : undefined;
      if (classifyFailure(err) === "fail") {
        remaining.push({ ...op, failed: true, error, status });
        if (op.kind === "create") failedCreates.add(op.id);
      } else {
        const attempts = op.attempts + 1;
        remaining.push({ ...op, attempts, nextAttemptAt: now + backoffMs(attempts), error, status });
        blocked = true;
      }
    }
  }
  return { queue: remaining, sent, rebases };
}

export interface AttentionItem {
  id: string;
  kind: Op["kind"];
  title: string;
  action: string;
  error: string;
  /** A task edit refused because the task changed elsewhere: resolve it as keep mine / use theirs. */
  conflict: boolean;
}

function actionLabel(o: Op): string {
  switch (o.kind) {
    case "capture":
      return "Capture";
    case "process":
      return PROCESS_ACTIONS[o.input.target];
    case "create":
      return o.input.parentTaskId ? "New subtask" : `New ${o.entity}`;
    case "delete":
      return `Delete ${o.entity}`;
    case "projectPatch":
      return "Project edit";
    case "taskPatch":
      return "Task edit";
  }
}

const PROCESS_ACTIONS: Record<ProcessInboxItemInput["target"], string> = {
  task: "Turn into a task",
  project: "Turn into a project",
  resource: "Save as a resource",
  discard: "Discard",
};

/** Everything the server refused, oldest first, in plain words (Settings → Needs attention). */
export function attentionItems(queue: Op[]): AttentionItem[] {
  return queue
    .filter((o) => o.failed)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((o) => ({
      id: o.id,
      kind: o.kind,
      title: o.kind === "capture" ? o.input.title : o.title,
      action: actionLabel(o),
      error: o.error ?? "The server rejected it",
      conflict: o.kind === "taskPatch" && o.status === 409,
    }));
}

/** Removes an op; discarding a capture or a new task also drops the work waiting on it. */
export function discardOp(queue: Op[], id: string): Op[] {
  const target = queue.find((o) => o.id === id);
  const clientId = target?.kind === "capture" ? target.input.clientId : undefined;
  const madeTask = target?.kind === "create";
  return queue.filter(
    (o) => o.id !== id && !(clientId && o.kind === "process" && o.ref.clientId === clientId) && !(madeTask && neededTask(o) === id),
  );
}

export interface InboxRow {
  key: string;
  title: string;
  type: InboxType;
  sync: "synced" | "pending" | "failed";
  error?: string;
  item?: InboxItem;
  details: CapturedDetails;
  /** How to process this row. */
  ref: ItemRef;
  /** The queued op behind this row's state (capture, or a failed process), for retry/discard. */
  opId?: string;
}

const refersTo = (op: ProcessOp, ref: ItemRef) =>
  Boolean((op.ref.itemId && op.ref.itemId === ref.itemId) || (op.ref.clientId && op.ref.clientId === ref.clientId));

const detailsOf = ({ areaId, projectId, priority, dueDate, remindAt, recurrence }: CapturedDetails): CapturedDetails => ({
  areaId,
  projectId,
  priority,
  dueDate,
  remindAt,
  recurrence,
});

/** Reminders on captures the server doesn't have yet, in the shape inboxReminders reads. */
export function unsyncedReminders(server: InboxItem[], queue: Op[]) {
  const known = new Set(server.map((i) => i.clientId));
  return queue
    .filter((o): o is CaptureOp => o.kind === "capture" && Boolean(o.input.remindAt) && !known.has(o.input.clientId))
    .map(({ input }) => ({ id: input.clientId, title: input.title, status: "captured", remindAt: input.remindAt }));
}

/**
 * Unsynced captures (newest first) above the server list. A capture leaves the
 * local list once the server has its clientId; an item with a pending process
 * leaves the list entirely, and comes back with the error if processing failed.
 */
export function mergeInbox(server: InboxItem[], queue: Op[]): InboxRow[] {
  const known = new Set(server.map((i) => i.clientId).filter(Boolean));
  const processes = queue.filter((o): o is ProcessOp => o.kind === "process");

  const local: InboxRow[] = queue
    .filter((o): o is CaptureOp => o.kind === "capture" && !known.has(o.input.clientId))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((op) => ({
      key: op.id,
      title: op.input.title,
      type: op.input.type ?? "task",
      sync: op.failed ? "failed" : "pending",
      ...(op.error && { error: op.error }),
      details: detailsOf(op.input),
      ref: { clientId: op.input.clientId },
      opId: op.id,
    }));
  const remote: InboxRow[] = server.map((item) => ({
    key: item.id,
    title: item.title,
    type: item.type ?? "task",
    sync: "synced",
    item,
    details: detailsOf(item),
    ref: item.clientId ? { itemId: item.id, clientId: item.clientId } : { itemId: item.id },
  }));

  return [...local, ...remote].flatMap((row): InboxRow[] => {
    const proc = processes.find((p) => refersTo(p, row.ref));
    if (!proc) return [row];
    if (!proc.failed) return [];
    return [{ ...row, sync: "failed", error: proc.error, opId: proc.id }];
  });
}
