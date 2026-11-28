import { requirePhotographer } from "@/lib/dal";
import { Card } from "@/components/ui/card";

// Shell for spec 01. Requests, upcoming, calendar and history arrive in specs 3–6.
export default async function DashboardPage() {
  await requirePhotographer();
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Card>
        <p className="text-muted">No bookings yet.</p>
      </Card>
    </section>
  );
}
