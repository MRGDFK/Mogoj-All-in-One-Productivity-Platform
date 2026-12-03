import { z } from "zod";
import { boundedDocSchema, DOCUMENT_LIMITS } from "./document.schema";
import { TaskStatus, Priority } from "../constants/enums";
import { tagSchema } from "./resource.schema";
import { recurrenceSchema } from "../recurrence";

const tiptapDocSchema = boundedDocSchema(DOCUMENT_LIMITS.short);

export const createTaskSchema = z
  .object({
    projectId: z.string().cuid().optional(),
    areaId: z.string().cuid().optional(),
    parentTaskId: z.string().cuid().optional(),
    title: z.string().min(1).max(300),
    description: tiptapDocSchema.optional(),
    status: z
      .enum([TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW, TaskStatus.DONE])
      .default(TaskStatus.TODO),
    priority: z
      .enum([Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.CRITICAL])
      .default(Priority.MEDIUM),
    dueDate: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
      z.coerce.date().optional()
    ),
    startDate: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
      z.coerce.date().optional()
    ),
    tags: z.array(tagSchema).max(20).default([]),
    isRecurring: z.boolean().default(false),
    recurrence: recurrenceSchema.nullable().optional(),
    remindAt: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
      z.coerce.date().optional()
    ),
    order: z.number().optional(),
    // Client-generated id so an offline create can be retried without duplicating (mobile).
    clientId: z.string().uuid().optional(),
  });
// No project and no area is allowed: that's a quick task.
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z.object({
  projectId: z.string().cuid().optional().nullable(),
  areaId: z.string().cuid().optional().nullable(),
  title: z.string().min(1).max(300).optional(),
  description: tiptapDocSchema.optional().nullable(),
  status: z
    .enum([TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW, TaskStatus.DONE])
    .optional(),
  priority: z
    .enum([Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.CRITICAL])
    .optional(),
  // "" means no change; null clears the date (coerce would turn null into 1970).
  dueDate: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.union([z.null(), z.coerce.date()]).optional()
  ),
  startDate: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.union([z.null(), z.coerce.date()]).optional()
  ),
  tags: z.array(tagSchema).max(20).optional(),
  isRecurring: z.boolean().optional(),
  recurrence: recurrenceSchema.nullable().optional(),
  // null clears the reminder
  remindAt: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.union([z.null(), z.coerce.date()]).optional()
  ),
  order: z.number().optional(),
  // Optimistic concurrency (mobile offline edits): only update if the task is
  // still at this version, otherwise 409. The web never sends it.
  ifUpdatedAt: z
    .string()
    .datetime({ offset: true })
    .transform((s) => new Date(s))
    .optional(),
});
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const createSubtaskSchema = createTaskSchema.omit({ parentTaskId: true });
export type CreateSubtaskInput = z.infer<typeof createSubtaskSchema>;

export const reorderTasksSchema = z.object({
  status: z.enum([TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW, TaskStatus.DONE]),
  order: z.number(),
});
export type ReorderTaskInput = z.infer<typeof reorderTasksSchema>;

export const taskQuerySchema = z.object({
  projectId: z.string().cuid().optional(),
  areaId: z.string().cuid().optional(),
  status: z
    .enum([TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW, TaskStatus.DONE])
    .optional(),
  priority: z
    .enum([Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.CRITICAL])
    .optional(),
  dueBefore: z.coerce.date().optional(),
  dueAfter: z.coerce.date().optional(),
  tag: z.string().max(200).optional(),
  q: z.string().max(200).optional(),
  /** Only tasks whose area is in this section (case-insensitive). */
  section: z.string().trim().min(1).max(40).optional(),
  // Defaults to true so the "All Tasks" list shows top-level tasks with
  // subtasks nested underneath, instead of a flat mix of both.
  topLevelOnly: z.coerce.boolean().default(true),
  // Delta sync: only tasks with updatedAt strictly after this instant.
  updatedSince: z
    .string()
    .datetime({ offset: true })
    .transform((s) => new Date(s))
    .optional(),
});
export type TaskQuery = z.infer<typeof taskQuerySchema>;
