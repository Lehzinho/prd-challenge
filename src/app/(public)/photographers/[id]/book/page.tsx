import Link from "next/link";
import { requireClient } from "@/lib/dal";
import { getBookingQuote } from "@/features/bookings/service";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { BookingForm } from "./booking-form";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ start?: string; length?: string }>;
};

// Client only. Under the public /photographers prefix, so the role check is here (spec 02 note).
export default async function BookPage({ params, searchParams }: Props) {
  await requireClient();
  const { id } = await params;
  const sp = await searchParams;
  const start = sp.start ? new Date(sp.start) : null;
  const length = Number(sp.length);
  const quote = start && !Number.isNaN(start.getTime()) ? await getBookingQuote(id, start, length) : null;

  if (!quote) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Request a session</h1>
        <Card>
          <p role="alert" className="text-danger">This time is no longer available. Please pick another time.</p>
          <Link href={`/photographers/${id}`} className="mt-2 inline-block underline">Back to free times</Link>
        </Card>
      </section>
    );
  }

  const date = localDateOf(quote.startsAt);
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Request a session with {quote.photographer.name}</h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted">When</dt>
          <dd>{formatDate(date)}, {formatTime(quote.startsAt)}–{formatTime(quote.endsAt)} (São Paulo time)</dd>
          <dt className="text-muted">Session</dt>
          <dd>{quote.lengthMinutes / 60}h × {formatBRL(quote.price.hourlyRateCents)}/h = {formatBRL(quote.price.totalCents)}</dd>
          <dt className="text-muted">Deposit now (30%)</dt>
          <dd className="font-semibold">{formatBRL(quote.price.depositCents)}</dd>
          <dt className="text-muted">Balance</dt>
          <dd>{formatBRL(quote.price.totalCents - quote.price.depositCents)}, paid to the photographer after the shoot</dd>
        </dl>
      </Card>
      <Card>
        <h2 className="font-semibold">Cancellation</h2>
        <p className="mt-1 text-sm text-muted">
          This is a request: the photographer accepts or declines it. Declined, or cancelled while still pending:
          full refund. Once accepted, cancel 48 hours or more before the start for a full refund; after that the
          deposit is not refunded.
        </p>
        {quote.within48h ? (
          <p className="mt-2 text-sm font-medium text-warning">
            This session starts in less than 48 hours. If the photographer accepts, the deposit cannot be refunded.
          </p>
        ) : null}
      </Card>
      <Card>
        <BookingForm
          photographerId={quote.photographer.id}
          startsAt={quote.startsAt.toISOString()}
          lengthMinutes={quote.lengthMinutes}
          depositLabel={formatBRL(quote.price.depositCents)}
        />
      </Card>
    </section>
  );
}
