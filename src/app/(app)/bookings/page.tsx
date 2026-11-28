import { requireClient } from "@/lib/dal";
import { Card } from "@/components/ui/card";

// Shell for spec 01. The client's bookings arrive in specs 3–5.
export default async function MyBookingsPage() {
  await requireClient();
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">My bookings</h1>
      <Card>
        <p className="text-muted">No bookings yet.</p>
      </Card>
    </section>
  );
}
