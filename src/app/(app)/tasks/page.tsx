import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { listTasks } from "@/features/tasks/service";
import { listFiltersSchema, TASK_STATUSES } from "@/features/tasks/schema";
import { EmptyState } from "@/components/ui/card";
import { StatusSelect } from "./status-select";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const filters = listFiltersSchema.parse(await searchParams);
  const tasks = await listTasks(user, filters);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tasks</h1>
        <Link href="/tasks/new" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-fg">
          New task
        </Link>
      </div>

      {/* GET form: filters live in the URL, so they are shareable and survive reload */}
      <form className="flex flex-wrap gap-3" role="search">
        <input
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder="Search by title"
          aria-label="Search by title"
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm"
        />
        <select
          name="status"
          defaultValue={filters.status ?? ""}
          aria-label="Filter by status"
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>
          ))}
        </select>
        <button className="rounded-md border border-border bg-surface px-4 py-2 text-sm" type="submit">
          Apply
        </button>
      </form>

      {tasks.length === 0 ? (
        <EmptyState title="No tasks found" hint="Try another filter or create a new task." />
      ) : (
        <table className="w-full overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface text-sm">
          <thead className="bg-bg text-left text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Title</th>
              <th className="px-4 py-2 font-medium">Owner</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id} className="border-t border-border">
                <td className="px-4 py-2">{t.title}</td>
                <td className="px-4 py-2 text-muted">{t.owner.name}</td>
                <td className="px-4 py-2"><StatusSelect id={t.id} status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
