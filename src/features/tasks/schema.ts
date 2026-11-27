import { z } from "zod";

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const createTaskSchema = z.object({
  title: z.string().trim().min(3, "Title must have at least 3 characters").max(120),
  notes: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const updateStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(TASK_STATUSES),
});

export const listFiltersSchema = z.object({
  status: z.enum(TASK_STATUSES).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
});

// Business rule example: a DONE task cannot go back to TODO directly.
export function isAllowedTransition(from: TaskStatus, to: TaskStatus) {
  if (from === to) return false;
  if (from === "DONE" && to === "TODO") return false;
  return true;
}
