import { z } from "zod";
import { boundedDocSchema, DOCUMENT_LIMITS } from "./document.schema";
import { InboxType, Priority } from "../constants/enums";
import { recurrenceSchema } from "../recurrence";

const tiptapDocSchema = boundedDocSchema(DOCUMENT_LIMITS.short);
const prioritySchema = z.enum([Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.CRITICAL]);

export const createInboxItemSchema = z.object({
  title: z.string().min(1).max(300),
  body: tiptapDocSchema.optional(),
  type: z
    .enum([InboxType.TASK, InboxType.PROJECT, InboxType.NOTE, InboxType.IDEA])
    .default(InboxType.TASK),
  attachments: z.array(z.string().url()).max(10).default([]),
  // Optional details, in the same format as a task; processing into a task carries them over.
  areaId: z.string().cuid().optional(),
  projectId: z.string().cuid().optional(),
  priority: prioritySchema.optional(),
  dueDate: z.preprocess((val) => (val === "" || val === null ? undefined : val), z.coerce.date().optional()),
  remindAt: z.preprocess((val) => (val === "" || val === null ? undefined : val), z.coerce.date().optional()),
  recurrence: recurrenceSchema.nullable().optional(),
  // Client-generated id so an offline capture can be retried without duplicating.
  clientId: z.string().uuid().optional(),
});
export type CreateInboxItemInput = z.infer<typeof createInboxItemSchema>;

export const updateInboxItemSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  body: tiptapDocSchema.optional().nullable(),
  type: z.enum([InboxType.TASK, InboxType.PROJECT, InboxType.NOTE, InboxType.IDEA]).optional(),
  attachments: z.array(z.string().url()).max(10).optional(),
});
export type UpdateInboxItemInput = z.infer<typeof updateInboxItemSchema>;

// Discriminated union: the process payload shape depends on what the item is
// being promoted to. `target` picks the branch; every branch always yields a
// new entity except `discard`, which just marks the item processed.
export const processInboxItemSchema = z.discriminatedUnion("target", [
  z.object({
    target: z.literal("task"),
    // Left out: keep what was captured. null: clear it.
    areaId: z.string().cuid().nullable().optional(),
    projectId: z.string().cuid().nullable().optional(),
    priority: prioritySchema.optional(),
    dueDate: z.union([z.null(), z.coerce.date()]).optional(),
    remindAt: z.union([z.null(), z.coerce.date()]).optional(),
    recurrence: recurrenceSchema.nullable().optional(),
  }),
  z.object({
    target: z.literal("project"),
    areaId: z.string().cuid(),
  }),
  z.object({
    target: z.literal("resource"),
    areaId: z.string().cuid().optional(),
    projectId: z.string().cuid().optional(),
  }),
  z.object({
    target: z.literal("discard"),
  }),
]);
export type ProcessInboxItemInput = z.infer<typeof processInboxItemSchema>;

export const inboxQuerySchema = z.object({
  status: z.enum(["captured", "processed"]).optional(),
  type: z.enum([InboxType.TASK, InboxType.PROJECT, InboxType.NOTE, InboxType.IDEA]).optional(),
});
export type InboxQuery = z.infer<typeof inboxQuerySchema>;
