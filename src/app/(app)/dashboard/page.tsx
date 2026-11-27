import { getCurrentUser } from "@/lib/dal";
import { getTaskSummary } from "@/features/tasks/service";
import { Card } from "@/components/ui/card";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const summary = await getTaskSummary(user);
  const items = [
    { label: "To do", value: summary.TODO },
    { label: "In progress", value: summary.IN_PROGRESS },
    { label: "Done", value: summary.DONE },
  ];
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {items.map((i) => (
          <Card key={i.label}>
            <p className="text-sm text-muted">{i.label}</p>
            <p className="mt-1 text-3xl font-semibold">{i.value}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
