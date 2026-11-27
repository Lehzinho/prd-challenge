import "server-only";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import { isAllowedTransition, type TaskStatus } from "./schema";

// Service layer: business rules + permissions + persistence.
// Actions/pages stay thin and never call db directly.

export async function listTasks(user: CurrentUser, filters: { status?: TaskStatus; q?: string }) {
  return db.task.findMany({
    where: {
      ...(can.viewAllTasks(user) ? {} : { ownerId: user.id }),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q ? { title: { contains: filters.q, mode: "insensitive" as const } } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      owner: { select: { name: true } },
    },
  });
}

export async function createTask(user: CurrentUser, data: { title: string; notes?: string }) {
  return db.task.create({ data: { ...data, ownerId: user.id } });
}

export async function updateTaskStatus(user: CurrentUser, id: string, status: TaskStatus) {
  const task = await db.task.findUnique({ where: { id } });
  // Same message for "not found" and "not yours": don't leak which ids exist.
  if (!task || !can.updateTask(user, task)) throw new ForbiddenError();
  if (!isAllowedTransition(task.status, status)) {
    throw new Error(`Cannot move a task from ${task.status} to ${status}.`);
  }
  return db.task.update({ where: { id }, data: { status } });
}

export async function getTaskSummary(user: CurrentUser) {
  const rows = await db.task.groupBy({
    by: ["status"],
    where: can.viewAllTasks(user) ? {} : { ownerId: user.id },
    _count: { _all: true },
  });
  const summary: Record<TaskStatus, number> = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const r of rows) summary[r.status] = r._count._all;
  return summary;
}
