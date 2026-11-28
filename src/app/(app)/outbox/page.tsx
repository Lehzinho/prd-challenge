import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { listMyMessages } from "@/features/notifications/service";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";

// Spec 08 (C5, N5): simulated emails and SMS addressed to the logged-in user only.
export default async function OutboxPage() {
  const user = await getCurrentUser();
  const messages = await listMyMessages(user);
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Outbox</h1>
        <p className="text-sm text-muted">
          Emails and text messages Lenslink would send you. Nothing is really sent in this demo.
        </p>
      </div>
      {messages.length === 0 ? (
        <Card><p className="text-muted">No messages yet.</p></Card>
      ) : (
        <ul aria-label="Messages" className="space-y-3">
          {messages.map((m) => (
            <li key={m.id}>
              <Card>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium">
                    {m.channel === "SMS" ? "Text message" : "Email"} to {m.to}
                  </span>
                  <span className="text-muted">
                    {formatDate(localDateOf(m.createdAt))}, {formatTime(m.createdAt)}
                  </span>
                </div>
                {m.subject ? <h2 className="mt-1 font-semibold">{m.subject}</h2> : null}
                <p className="mt-2 whitespace-pre-line text-sm">{m.body}</p>
                <Link href={`/bookings/${m.bookingId}`} className="mt-2 inline-block text-sm underline">Open booking</Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
