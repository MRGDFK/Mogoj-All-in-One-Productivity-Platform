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
  updateTaskSchema,
  type CreateInboxItemInput,
  type InboxItem,
  type InboxType,
  type Priority,
  type ProcessInboxItemInput,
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
}

export interface TaskPatchOp extends OpBase {
  kind: "taskPatch";
  taskId: string;
  title: string;
  patch: TaskPatch;
  /** The task version this edit was made on; sent as ifUpdatedAt so a newer web edit isn't overwritten. */
  baseUpdatedAt: string;
}

export type Entity = "task" | "project" | "resource";

/** A task/project/resource made from the phone's create forms; input carries the clientId (retry-safe POST). */
export interface CreateOp extends OpBase {
  kind: "create";
  entity: Entity;
  title: string;
  input: Record<string, unknown> & { clientId: string };
}

export type Op = CaptureOp | ProcessOp | TaskPatchOp | CreateOp;

export const CREATE_PATH: Record<Entity, string> = { task: "/tasks", project: "/projects", resource: "/resources" };

export interface CreateFields {
  title: string;
  areaId?: string;
  projectId?: string;
  priority?: Task["priority"];
  /** Noon-UTC ISO string (deadline.ts), tasks only. */
  dueDate?: string | null;
  /** Resources: note or link (pdf/image need an upload, web only). */
  type?: "note" | "link";
  url?: string;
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
    input = { name: title, areaId: f.areaId, priority };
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

// Our own writes move a task from one version to the next; edits made on the
// old version follow along instead of conflicting with ourselves.
function rebaseOne(op: TaskPatchOp, rebases: Rebase[]): TaskPatchOp {
  let base = op.baseUpdatedAt;
  for (const r of rebases) if (r.taskId === op.taskId && r.from === base) base = r.to;
  return base === op.baseUpdatedAt ? op : { ...op, baseUpdatedAt: base };
}

export function applyRebases(queue: Op[], rebases: Rebase[]): Op[] {
  if (!rebases.length) return queue;
  return queue.map((o) => (o.kind === "taskPatch" ? rebaseOne(o, rebases) : o));
}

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
  task: Task;
  sync: "synced" | "pending" | "failed";
  error?: string;
  status?: number;
  opId?: string;
}

/** Tasks as the phone shows them: pending edits applied in order; a failed edit shows the server version plus its error. */
export function applyTaskEdits(tasks: Task[], queue: Op[]): TaskRow[] {
  const edits = queue.filter((o): o is TaskPatchOp => o.kind === "taskPatch");
  return tasks.map((task) => {
    const mine = edits.filter((e) => e.taskId === task.id);
    const failed = mine.find((e) => e.failed);
    const pending = mine.filter((e) => !e.failed);
    const patched = pending.reduce((t, e) => ({ ...t, ...e.patch }) as Task, task);
    if (failed) return { key: task.id, task: patched, sync: "failed", error: failed.error, status: failed.status, opId: failed.id };
    return { key: task.id, task: patched, sync: pending.length ? "pending" : "synced" };
  });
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
 * to a process op queued behind it) and the new updatedAt for a task edit
 * (later edits of that task are rebased onto it).
 */
export async function flushQueue(
  queue: Op[],
  send: (op: Op) => Promise<string | void>,
  now: number,
): Promise<{ queue: Op[]; sent: string[]; rebases: Rebase[] }> {
  const remaining: Op[] = [];
  const sent: string[] = [];
  const rebases: Rebase[] = [];
  const serverIds = new Map<string, string>();
  const failedCaptures = new Set(queue.filter((o) => o.kind === "capture" && o.failed).map((o) => o.id));
  let blocked = false;

  for (const queued of queue) {
    let op = queued;
    if (op.kind === "process" && !op.ref.itemId && op.ref.clientId && serverIds.has(op.ref.clientId)) {
      op = { ...op, ref: { ...op.ref, itemId: serverIds.get(op.ref.clientId) } };
    }
    if (op.kind === "taskPatch") op = rebaseOne(op, rebases);
    if (blocked || op.failed) {
      remaining.push(op);
      continue;
    }
    if (op.kind === "process" && !op.ref.itemId && op.ref.clientId && failedCaptures.has(op.ref.clientId)) {
      remaining.push({ ...op, failed: true, error: "Its capture couldn't sync, so it can't be processed yet" });
      continue;
    }
    if (op.nextAttemptAt > now) {
      remaining.push(op);
      blocked = true;
      continue;
    }
    try {
      const result = await send(op);
      if (op.kind === "capture" && result) serverIds.set(op.input.clientId, result);
      if (op.kind === "taskPatch" && result) rebases.push({ taskId: op.taskId, from: op.baseUpdatedAt, to: result });
      sent.push(op.id);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      const status = err instanceof ApiRequestError ? err.status : undefined;
      if (classifyFailure(err) === "fail") {
        remaining.push({ ...op, failed: true, error, status });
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
      action:
        o.kind === "capture"
          ? "Capture"
          : o.kind === "process"
            ? PROCESS_ACTIONS[o.input.target]
            : o.kind === "create"
              ? `New ${o.entity}`
              : "Task edit",
      error: o.error ?? "The server rejected it",
      conflict: o.kind === "taskPatch" && o.status === 409,
    }));
}

/** Removes an op; discarding a capture also drops the process op waiting on it. */
export function discardOp(queue: Op[], id: string): Op[] {
  const target = queue.find((o) => o.id === id);
  const clientId = target?.kind === "capture" ? target.input.clientId : undefined;
  return queue.filter((o) => o.id !== id && !(clientId && o.kind === "process" && o.ref.clientId === clientId));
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
