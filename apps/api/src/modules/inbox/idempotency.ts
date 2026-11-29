import type { ProcessInboxItemInput } from "@mogoj/shared";

// Pure retry rules for inbox capture/processing (offline mobile clients may
// resend). No Prisma client import so they stay unit-testable.

type ProcessTarget = ProcessInboxItemInput["target"];

interface ProcessState {
  status: "captured" | "processed";
  promotedToTaskId: string | null;
  promotedToProjectId: string | null;
  promotedToResourceId: string | null;
}

/**
 * What a processed item was processed into, or null if still captured.
 * A processed item with no link reads as "discard": either it was discarded,
 * or its promoted record was deleted later (onDelete: SetNull).
 */
export function processedTarget(item: ProcessState): ProcessTarget | null {
  if (item.status !== "processed") return null;
  if (item.promotedToTaskId) return "task";
  if (item.promotedToProjectId) return "project";
  if (item.promotedToResourceId) return "resource";
  return "discard";
}

export function decideProcess(
  item: ProcessState,
  target: ProcessTarget,
): "proceed" | "return-existing" | "conflict" {
  const done = processedTarget(item);
  if (done === null) return "proceed";
  return done === target ? "return-existing" : "conflict";
}

/** Prisma unique-constraint violation. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}
