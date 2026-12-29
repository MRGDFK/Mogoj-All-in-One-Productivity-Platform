import type { Prisma } from "@prisma/client";
import type {
  CreateInboxItemInput,
  UpdateInboxItemInput,
  InboxQuery,
  ProcessInboxItemInput,
} from "@mogoj/shared";
import { prisma } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { writeActivityLog } from "../activity/activity.service.js";
import { toJsonInput } from "../../utils/prismaJson.js";
import { decideProcess, isUniqueViolation, processedTarget } from "./idempotency.js";
import { carryOver } from "./carryOver.js";

async function assertProjectOwnership(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
  if (!project) throw ApiError.badRequest("Invalid projectId");
}

/** The area to store with a capture: the project's own, which a given areaId must match. */
async function resolveCapturedArea(userId: string, { projectId, areaId }: CreateInboxItemInput) {
  if (!projectId) {
    if (areaId) await assertAreaOwnership(userId, areaId);
    return areaId;
  }
  const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
  if (!project) throw ApiError.badRequest("Invalid projectId");
  if (areaId && areaId !== project.areaId) throw ApiError.badRequest("The project isn't in this area");
  return project.areaId;
}

async function assertAreaOwnership(userId: string, areaId: string) {
  const area = await prisma.area.findFirst({ where: { id: areaId, userId } });
  if (!area) throw ApiError.badRequest("Invalid areaId");
}

export async function listInboxItems(userId: string, query: InboxQuery) {
  return prisma.inboxItem.findMany({
    where: {
      userId,
      ...(query.status && { status: query.status }),
      ...(query.type && { type: query.type }),
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getUnprocessedCount(userId: string) {
  return prisma.inboxItem.count({ where: { userId, status: "captured" } });
}

export async function createInboxItem(userId: string, input: CreateInboxItemInput) {
  const { clientId } = input;
  // Retried capture (same clientId): hand back the original, no second log.
  if (clientId) {
    const existing = await prisma.inboxItem.findFirst({ where: { userId, clientId } });
    if (existing) return existing;
  }

  const data: Prisma.InboxItemUncheckedCreateInput = {
    userId,
    title: input.title,
    body: toJsonInput(input.body),
    type: input.type,
    attachments: input.attachments,
    areaId: await resolveCapturedArea(userId, input),
    projectId: input.projectId,
    priority: input.priority,
    dueDate: input.dueDate,
    remindAt: input.remindAt,
    recurrence: toJsonInput(input.recurrence ?? undefined),
    clientId,
  };

  let item;
  try {
    item = await prisma.inboxItem.create({ data });
  } catch (err) {
    // A concurrent retry with the same clientId won the insert.
    if (clientId && isUniqueViolation(err)) {
      return prisma.inboxItem.findFirstOrThrow({ where: { userId, clientId } });
    }
    throw err;
  }
  await writeActivityLog({ userId, entityType: "inbox", entityId: item.id, action: "created" });
  return item;
}

export async function getInboxItemById(userId: string, id: string) {
  const item = await prisma.inboxItem.findFirst({ where: { id, userId } });
  if (!item) throw ApiError.notFound("Inbox item not found");
  return item;
}

export async function updateInboxItem(userId: string, id: string, input: UpdateInboxItemInput) {
  await getInboxItemById(userId, id);

  const data: Prisma.InboxItemUncheckedUpdateInput = {
    ...(input.title !== undefined && { title: input.title }),
    ...(input.body !== undefined && { body: toJsonInput(input.body) }),
    ...(input.type !== undefined && { type: input.type }),
    ...(input.attachments !== undefined && { attachments: input.attachments }),
  };

  const item = await prisma.inboxItem.update({ where: { id }, data });
  await writeActivityLog({ userId, entityType: "inbox", entityId: item.id, action: "updated" });
  return item;
}

export async function deleteInboxItem(userId: string, id: string) {
  await getInboxItemById(userId, id);
  await prisma.inboxItem.delete({ where: { id } });
  await writeActivityLog({ userId, entityType: "inbox", entityId: id, action: "deleted" });
}

// Thrown inside a process transaction when another request processed the
// item first; rolls back the record this request just created.
class AlreadyProcessed extends Error {}

function alreadyProcessedError(item: Parameters<typeof processedTarget>[0]) {
  const done = processedTarget(item);
  return ApiError.conflict(
    done === "discard"
      ? "This inbox item has already been processed (discarded)"
      : `This inbox item has already been processed into a ${done}`,
  );
}

// Marks the item processed only if it is still captured, so two concurrent
// calls can't both promote it.
async function claimInboxItem(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
  link: Prisma.InboxItemUncheckedUpdateManyInput = {},
) {
  const { count } = await tx.inboxItem.updateMany({
    where: { id, userId, status: "captured" },
    data: { status: "processed", processedAt: new Date(), ...link },
  });
  if (count === 0) throw new AlreadyProcessed();
  return tx.inboxItem.findFirstOrThrow({ where: { id, userId } });
}

// Safe to retry: the same target returns the already-processed item (same
// shape as the first success, no new record or log); another target is 409.
export async function processInboxItem(userId: string, id: string, input: ProcessInboxItemInput) {
  const item = await getInboxItemById(userId, id);
  const decision = decideProcess(item, input.target);
  if (decision === "return-existing") return item;
  if (decision === "conflict") throw alreadyProcessedError(item);

  try {
    return await promoteInboxItem(userId, id, item, input);
  } catch (err) {
    if (!(err instanceof AlreadyProcessed)) throw err;
    const fresh = await getInboxItemById(userId, id);
    if (decideProcess(fresh, input.target) === "return-existing") return fresh;
    throw alreadyProcessedError(fresh);
  }
}

async function promoteInboxItem(
  userId: string,
  id: string,
  item: Awaited<ReturnType<typeof getInboxItemById>>,
  input: ProcessInboxItemInput,
) {
  if (input.target === "discard") {
    const updated = await claimInboxItem(prisma, userId, id);
    await writeActivityLog({ userId, entityType: "inbox", entityId: id, action: "promoted" });
    return updated;
  }

  if (input.target === "task") {
    // No project or area is fine: it becomes a quick task.
    // areaId always mirrors the project's area once a project is chosen —
    // same rule as task.service.ts's createTask/updateTask.
    const captured = item.projectId ? await prisma.project.findFirst({ where: { id: item.projectId, userId } }) : null;
    const values = carryOver(item, captured?.areaId ?? null, input);
    let areaId = values.areaId;
    if (values.projectId) {
      const project = await prisma.project.findFirst({ where: { id: values.projectId, userId } });
      if (!project) throw ApiError.badRequest("Invalid projectId");
      areaId = project.areaId;
    } else if (areaId) {
      await assertAreaOwnership(userId, areaId);
    }

    const taskData: Prisma.TaskUncheckedCreateInput = {
      userId,
      title: item.title,
      description: toJsonInput(item.body),
      projectId: values.projectId,
      areaId,
      priority: values.priority,
      dueDate: values.dueDate,
      remindAt: values.remindAt,
      recurrence: toJsonInput(values.recurrence ?? undefined),
      isRecurring: Boolean(values.recurrence),
    };
    const { task, updated } = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({ data: taskData });
      const updated = await claimInboxItem(tx, userId, id, { promotedToTaskId: task.id });
      return { task, updated };
    });

    await writeActivityLog({ userId, entityType: "task", entityId: task.id, action: "created" });
    await writeActivityLog({ userId, entityType: "inbox", entityId: id, action: "promoted" });
    return updated;
  }

  if (input.target === "project") {
    await assertAreaOwnership(userId, input.areaId);

    const { project, updated } = await prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: { userId, areaId: input.areaId, name: item.title },
      });
      const updated = await claimInboxItem(tx, userId, id, { promotedToProjectId: project.id });
      return { project, updated };
    });

    await writeActivityLog({ userId, entityType: "project", entityId: project.id, action: "created" });
    await writeActivityLog({ userId, entityType: "inbox", entityId: id, action: "promoted" });
    return updated;
  }

  // target === "resource"
  // No project or area is fine: it becomes a loose note to link later.
  if (input.projectId) await assertProjectOwnership(userId, input.projectId);
  if (input.areaId) await assertAreaOwnership(userId, input.areaId);

  const resourceData: Prisma.ResourceUncheckedCreateInput = {
    userId,
    title: item.title,
    type: "note",
    content: toJsonInput(item.body),
    projects: input.projectId ? { connect: [{ id: input.projectId }] } : undefined,
    areas: input.areaId ? { connect: [{ id: input.areaId }] } : undefined,
  };
  const { resource, updated } = await prisma.$transaction(async (tx) => {
    const resource = await tx.resource.create({ data: resourceData });
    const updated = await claimInboxItem(tx, userId, id, { promotedToResourceId: resource.id });
    return { resource, updated };
  });

  await writeActivityLog({ userId, entityType: "resource", entityId: resource.id, action: "created" });
  await writeActivityLog({ userId, entityType: "inbox", entityId: id, action: "promoted" });
  return updated;
}
