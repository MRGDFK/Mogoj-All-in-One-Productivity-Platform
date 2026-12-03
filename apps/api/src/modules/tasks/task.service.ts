import { Prisma, type Task } from "@prisma/client";
import { nextInstance, recurrenceSchema, shiftReminder } from "@mogoj/shared";
import type {
  CreateTaskInput,
  UpdateTaskInput,
  TaskQuery,
  CreateSubtaskInput,
  CreateWorkLogInput,
} from "@mogoj/shared";
import { prisma } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { createOnce } from "../../utils/createOnce.js";
import { writeActivityLog } from "../activity/activity.service.js";
import { toJsonInput } from "../../utils/prismaJson.js";
import { areaSectionWhere } from "../areas/sectionFilter.js";

async function assertAreaOwnership(userId: string, areaId: string) {
  const area = await prisma.area.findFirst({ where: { id: areaId, userId } });
  if (!area) throw ApiError.badRequest("Invalid areaId");
}

export async function listTasks(userId: string, query: TaskQuery) {
  const where: Prisma.TaskWhereInput = {
    userId,
    ...(query.topLevelOnly && { parentTaskId: null }),
    ...(query.projectId && { projectId: query.projectId }),
    ...(query.areaId && { areaId: query.areaId }),
    ...areaSectionWhere(query.section),
    ...(query.status && { status: query.status }),
    ...(query.priority && { priority: query.priority }),
    ...(query.q && { title: { contains: query.q, mode: "insensitive" } }),
    ...(query.updatedSince && { updatedAt: { gt: query.updatedSince } }),
    ...((query.dueBefore || query.dueAfter) && {
      dueDate: {
        ...(query.dueBefore && { lte: query.dueBefore }),
        ...(query.dueAfter && { gte: query.dueAfter }),
      },
    }),
  };

  if (query.tag) {
    where.AND = [
      { tags: { path: ["$", "*", "name"], string_contains: query.tag } },
    ];
  }

  return prisma.task.findMany({
    where,
    orderBy: [{ status: "asc" }, { order: "asc" }],
    include: {
      subtasks: { orderBy: { order: "asc" } },
      _count: { select: { resources: true } },
      project: { select: { id: true, name: true, color: true, icon: true } },
      area: { select: { id: true, name: true, color: true, icon: true } },
    },
  });
}

async function nextOrder(userId: string, status: string, projectId?: string, areaId?: string) {
  const last = await prisma.task.findFirst({
    where: { userId, status: status as never, ...(projectId && { projectId }), ...(areaId && { areaId }) },
    orderBy: { order: "desc" },
  });
  return (last?.order ?? 0) + 1;
}

// A task's areaId always mirrors its project's area when a project is set
// (so area rollups need only filter on areaId, never join through project),
// and is only directly settable once the task has no project.
async function resolveAreaId(userId: string, projectId: string | null | undefined, requestedAreaId: string | null | undefined) {
  if (projectId) {
    const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
    if (!project) throw ApiError.badRequest("Invalid projectId");
    return project.areaId;
  }
  if (requestedAreaId) await assertAreaOwnership(userId, requestedAreaId);
  return requestedAreaId ?? null;
}

// A retried create with the same clientId returns the first task (mobile offline queue).
export async function createTask(userId: string, input: CreateTaskInput) {
  const { record, created } = await createOnce(
    input.clientId,
    () => prisma.task.findFirst({ where: { userId, clientId: input.clientId } }),
    () => insertTask(userId, input),
  );
  if (created) await writeActivityLog({ userId, entityType: "task", entityId: record.id, action: "created" });
  return record;
}

async function insertTask(userId: string, input: CreateTaskInput) {
  const areaId = await resolveAreaId(userId, input.projectId, input.areaId);

  if (input.parentTaskId) {
    const parent = await prisma.task.findFirst({ where: { id: input.parentTaskId, userId } });
    if (!parent) throw ApiError.badRequest("Invalid parentTaskId");
    if (parent.parentTaskId) {
      throw ApiError.badRequest("Subtasks cannot be nested more than one level deep");
    }
  }

  const order = input.order ?? (await nextOrder(userId, input.status, input.projectId, areaId ?? undefined));

  const data: Prisma.TaskUncheckedCreateInput = {
    userId,
    projectId: input.projectId,
    areaId,
    parentTaskId: input.parentTaskId,
    title: input.title,
    description: toJsonInput(input.description),
    status: input.status,
    priority: input.priority,
    dueDate: input.dueDate,
    startDate: input.startDate,
    tags: toJsonInput(input.tags),
    isRecurring: input.isRecurring || Boolean(input.recurrence),
    recurrence: input.recurrence ? toJsonInput(input.recurrence) : undefined,
    remindAt: input.remindAt,
    order,
    clientId: input.clientId,
  };

  return prisma.task.create({ data });
}

export async function getTaskById(userId: string, id: string) {
  const task = await prisma.task.findFirst({
    where: { id, userId },
    include: {
      subtasks: { orderBy: { order: "asc" } },
      workLogs: { orderBy: { createdAt: "desc" } },
      project: { select: { id: true, name: true, color: true, icon: true } },
      area: { select: { id: true, name: true, color: true, icon: true } },
    },
  });
  if (!task) throw ApiError.notFound("Task not found");
  return task;
}

export async function updateTask(userId: string, id: string, input: UpdateTaskInput) {
  const existing = await getTaskById(userId, id);

  // Recompute areaId whenever the project changes, or whenever the task still
  // has a project (even if this update doesn't touch it) — this keeps areaId
  // pinned to the project's area and stops a stray client-sent areaId (see the
  // inbox ProcessModal bug) from ever drifting a project task's area out of sync.
  const projectId = input.projectId !== undefined ? input.projectId : existing.projectId;
  const needsAreaResolution = input.projectId !== undefined || input.areaId !== undefined || Boolean(projectId);
  const areaId = needsAreaResolution
    ? await resolveAreaId(userId, projectId, input.areaId !== undefined ? input.areaId : existing.areaId)
    : existing.areaId;

  const data: Prisma.TaskUncheckedUpdateInput = {
    ...(input.title !== undefined && { title: input.title }),
    ...(input.description !== undefined && { description: toJsonInput(input.description) }),
    ...(input.status !== undefined && { status: input.status }),
    ...(input.priority !== undefined && { priority: input.priority }),
    ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
    ...(input.startDate !== undefined && { startDate: input.startDate }),
    ...(input.tags !== undefined && { tags: toJsonInput(input.tags) }),
    ...(input.isRecurring !== undefined && { isRecurring: input.isRecurring }),
    ...(input.remindAt !== undefined && { remindAt: input.remindAt }),
    ...(input.recurrence !== undefined && {
      recurrence: input.recurrence ? toJsonInput(input.recurrence) : Prisma.DbNull,
      isRecurring: Boolean(input.recurrence),
    }),
    ...(input.order !== undefined && { order: input.order }),
    ...(input.projectId !== undefined && { projectId: input.projectId }),
    ...(needsAreaResolution && { areaId }),
  };

  let task;
  if (input.ifUpdatedAt) {
    // One conditional write, so a concurrent edit can't slip in between check and update.
    const { count } = await prisma.task.updateMany({ where: { id, userId, updatedAt: input.ifUpdatedAt }, data });
    if (count === 0) throw ApiError.conflict("This task was changed elsewhere");
    task = await prisma.task.findUniqueOrThrow({ where: { id } });
  } else {
    task = await prisma.task.update({ where: { id }, data });
  }

  let action: "updated" | "completed" | "moved" = "updated";
  if (input.status === "done" && existing.status !== "done") action = "completed";
  else if (input.projectId !== undefined || input.areaId !== undefined) action = "moved";

  await writeActivityLog({ userId, entityType: "task", entityId: task.id, action });

  if (action === "completed" && task.recurrence && !task.parentTaskId) {
    const next = await spawnNextOccurrence(userId, task);
    if (next) {
      await writeActivityLog({ userId, entityType: "task", entityId: next.id, action: "created" });
      task = await prisma.task.findUniqueOrThrow({ where: { id } });
    }
  }
  return task;
}

/**
 * Completing a repeating task creates its next copy (subtasks reset to todo) and moves the rule
 * onto it. Clearing the rule on the finished task is the guard: a second "done" spawns nothing.
 */
async function spawnNextOccurrence(userId: string, done: Task) {
  const parsed = recurrenceSchema.safeParse(done.recurrence);
  if (!parsed.success) return null;
  const { dueDate, rule } = nextInstance(parsed.data, done.dueDate, new Date());
  const startDate =
    done.startDate && done.dueDate ? new Date(done.startDate.getTime() + (dueDate.getTime() - done.dueDate.getTime())) : null;
  const remindAt = done.remindAt ? shiftReminder(done.remindAt, done.dueDate, dueDate) : null;
  const subtasks = await prisma.task.findMany({ where: { userId, parentTaskId: done.id }, orderBy: { order: "asc" } });
  const order = await nextOrder(userId, "todo", done.projectId ?? undefined, done.areaId ?? undefined);

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.task.updateMany({
      where: { id: done.id, userId, recurrence: { not: Prisma.DbNull } },
      data: { recurrence: Prisma.DbNull, isRecurring: false },
    });
    if (count === 0) return null;
    return tx.task.create({
      data: {
        userId,
        projectId: done.projectId,
        areaId: done.areaId,
        title: done.title,
        description: toJsonInput(done.description ?? undefined),
        status: "todo",
        priority: done.priority,
        dueDate,
        startDate,
        remindAt,
        tags: toJsonInput(done.tags),
        isRecurring: true,
        recurrence: toJsonInput(rule),
        order,
        subtasks: {
          create: subtasks.map((s) => ({
            userId,
            projectId: done.projectId,
            areaId: done.areaId,
            title: s.title,
            description: toJsonInput(s.description ?? undefined),
            priority: s.priority,
            tags: toJsonInput(s.tags),
            order: s.order,
          })),
        },
      },
    });
  });
}

export async function deleteTask(userId: string, id: string) {
  await getTaskById(userId, id);
  // Cascades to subtasks at the DB level.
  await prisma.task.delete({ where: { id } });
  await writeActivityLog({ userId, entityType: "task", entityId: id, action: "deleted" });
}

export async function listSubtasks(userId: string, parentTaskId: string) {
  await getTaskById(userId, parentTaskId);
  return prisma.task.findMany({ where: { userId, parentTaskId }, orderBy: { order: "asc" } });
}

export async function createSubtask(userId: string, parentTaskId: string, input: CreateSubtaskInput) {
  const parent = await getTaskById(userId, parentTaskId);
  if (parent.parentTaskId) {
    throw ApiError.badRequest("Subtasks cannot be nested more than one level deep");
  }

  const order = input.order ?? (await nextOrder(userId, input.status));

  const data: Prisma.TaskUncheckedCreateInput = {
    userId,
    parentTaskId,
    projectId: parent.projectId,
    areaId: parent.areaId,
    title: input.title,
    description: toJsonInput(input.description),
    status: input.status,
    priority: input.priority,
    dueDate: input.dueDate,
    startDate: input.startDate,
    tags: toJsonInput(input.tags),
    order,
  };

  const subtask = await prisma.task.create({ data });

  await writeActivityLog({ userId, entityType: "task", entityId: subtask.id, action: "created" });
  return subtask;
}

export async function createWorkLog(userId: string, taskId: string, input: CreateWorkLogInput) {
  await getTaskById(userId, taskId);
  return prisma.workLog.create({ data: { userId, taskId, body: input.body } });
}
