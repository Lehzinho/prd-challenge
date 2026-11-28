import Link from "next/link";
import { requireClient } from "@/lib/dal";
import { listMyBookings } from "@/features/bookings/service";
import { depositLabel, statusLabel } from "@/features/bookings/labels";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";

type Row = Awaited<ReturnType<typeof listMyBookings>>["upcoming"][number];

function BookingList({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {rows.map((b) => (
        <li key={b.id}>
          <Link href={`/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline">
            <span>
              {formatDate(localDateOf(b.startsAt))}, {formatTime(b.startsAt)}–{formatTime(b.endsAt)} · {b.photographer.name}
            </span>
            <span className="text-sm">
              <strong>{statusLabel[b.shownStatus]}</strong> · deposit {formatBRL(b.depositCents)} {depositLabel[b.depositStatus]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function MyBookingsPage() {
  const user = await requireClient();
  const { upcoming, other } = await listMyBookings(user);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">My bookings</h1>
        <Link href="/photographers" className="underline">Book a photographer</Link>
      </div>
      <Card>
        <h2 className="mb-2 text-lg font-semibold">Upcoming</h2>
        <BookingList rows={upcoming} empty="No upcoming bookings yet." />
      </Card>
      <Card>
        <h2 className="mb-2 text-lg font-semibold">Past and cancelled</h2>
        <BookingList rows={other} empty="Nothing here yet." />
      </Card>
    </section>
  );
}
