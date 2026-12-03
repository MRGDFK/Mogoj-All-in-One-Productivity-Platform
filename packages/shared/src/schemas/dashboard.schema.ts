import { z } from "zod";

export const dashboardQuerySchema = z.object({
  recentResourcesLimit: z.coerce.number().int().min(1).max(50).default(5),
  activityLimit: z.coerce.number().int().min(1).max(100).default(20),
  /** Only tasks and projects whose area is in this section (case-insensitive). */
  section: z.string().trim().min(1).max(40).optional(),
});
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

export const THROUGHPUT_RANGES = ["2w", "8w", "6m", "all"] as const;
export const throughputQuerySchema = z.object({
  range: z.enum(THROUGHPUT_RANGES).default("8w"),
});
export type ThroughputQuery = z.infer<typeof throughputQuerySchema>;
export type ThroughputRange = ThroughputQuery["range"];
