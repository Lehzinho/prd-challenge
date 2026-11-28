import Link from "next/link";
import { requirePhotographer } from "@/lib/dal";
import { listRequests } from "@/features/bookings/service";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { RespondButtons } from "@/components/respond-buttons";

// Spec 04: Requests. Upcoming list, calendar and history arrive in spec 06.
export default async function DashboardPage() {
  const user = await requirePhotographer();
  const requests = await listRequests(user);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Card>
        <h2 className="mb-3 text-lg font-semibold">Requests</h2>
        {requests.length === 0 ? (
          <p className="text-muted">No requests waiting.</p>
        ) : (
          <ul className="divide-y divide-border">
            {requests.map((r) => {
              const hours = (r.endsAt.getTime() - r.startsAt.getTime()) / 3_600_000;
              const when = `${formatDate(localDateOf(r.startsAt))}, ${formatTime(r.startsAt)}–${formatTime(r.endsAt)} (${hours}h)`;
              return (
                <li key={r.id} className="space-y-2 py-4" aria-label={`Request from ${r.client.name}, ${when}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/bookings/${r.id}`} className="font-medium hover:underline">
                      {r.client.name} · {when}
                    </Link>
                    <span className="text-sm text-muted">deposit {formatBRL(r.depositCents)} paid</span>
                  </div>
                  <p className="text-sm">{r.location}</p>
                  <p className="whitespace-pre-line text-sm text-muted">{r.note}</p>
                  <RespondButtons id={r.id} canAccept={r.canAccept} label={`${r.client.name}, ${when}`} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
