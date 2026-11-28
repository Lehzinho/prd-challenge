import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { getBooking } from "@/features/bookings/service";
import { depositLabel, statusLabel } from "@/features/bookings/labels";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { RespondButtons } from "@/components/respond-buttons";
import { CancelButton } from "@/components/cancel-button";
import { CopyLink } from "@/components/copy-link";
import { ReviewForm } from "@/components/review-form";
import { Stars } from "@/components/stars";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };

// Its client or its photographer only (can.viewBooking); anyone else gets a 404.
export default async function BookingPage({ params, searchParams }: Props) {
  const user = await getCurrentUser();
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const b = await getBooking(user, id);
  if (!b) notFound();

  return (
    <section className="space-y-6">
      {isNew && b.status === "PENDING" ? (
        <Card>
          <p role="status" className="font-semibold text-success">Request sent</p>
          <p className="mt-1 text-sm">
            Your deposit of {formatBRL(b.depositCents)} is paid. {b.photographer.name} will accept or decline your
            request; if declined, you get a full refund.
          </p>
        </Card>
      ) : null}
      {b.status === "CANCELLED" ? (
        <Card>
          {/* Persistent and announced: the cancel card (and its message) is gone after revalidation. */}
          <p role="status" className="font-semibold">
            {b.cancelledBy ? `Cancelled by the ${b.cancelledBy === "PHOTOGRAPHER" ? "photographer" : "client"}.` : "Cancelled."} Deposit of{" "}
            {formatBRL(b.depositCents)} {b.depositStatus === "FORFEITED" ? "not refunded" : "refunded"}.
          </p>
        </Card>
      ) : null}
      {/* Name the other party: the client sees the photographer, the photographer sees the client. */}
      <h1 className="text-2xl font-semibold">
        Booking with {user.role === "PHOTOGRAPHER" ? b.client.name : b.photographer.name}
      </h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-muted">Status</dt>
          <dd>
            <strong>{statusLabel[b.shownStatus]}</strong>
            {b.status === "CANCELLED" && b.cancelledBy ? ` by the ${b.cancelledBy === "CLIENT" ? "client" : "photographer"}` : ""}
          </dd>
          <dt className="text-muted">When</dt>
          <dd>{formatDate(localDateOf(b.startsAt))}, {formatTime(b.startsAt)}–{formatTime(b.endsAt)} (São Paulo time)</dd>
          <dt className="text-muted">Client</dt>
          <dd>{b.client.name} · {b.clientPhone}</dd>
          <dt className="text-muted">Location</dt>
          <dd>{b.location}</dd>
          <dt className="text-muted">Note</dt>
          <dd className="whitespace-pre-line">{b.note}</dd>
          <dt className="text-muted">Total</dt>
          <dd>{formatBRL(b.totalCents)}</dd>
          <dt className="text-muted">Deposit (30%)</dt>
          <dd>{formatBRL(b.depositCents)} {depositLabel[b.depositStatus]}</dd>
        </dl>
      </Card>
      {b.canRespond ? (
        <Card>
          <h2 className="mb-2 font-semibold">Answer this request</h2>
          <RespondButtons id={b.id} canAccept={b.canAccept} label={`${b.client.name}`} />
        </Card>
      ) : null}
      {b.review ? (
        <Card>
          <h2 className="mb-1 font-semibold">{user.role === "CLIENT" ? "Your review" : "Client review"}</h2>
          <Stars rating={b.review.rating} />
          {b.review.text ? <p className="mt-1 whitespace-pre-line text-sm">{b.review.text}</p> : null}
        </Card>
      ) : b.canReview ? (
        <Card>
          <h2 className="mb-2 font-semibold">Review this session</h2>
          <ReviewForm bookingId={b.id} />
        </Card>
      ) : null}
      <Card>
        <h2 className="mb-1 font-semibold">Share link</h2>
        <p className="mb-2 text-sm text-muted">
          Anyone with this link can see the photographer, date, time
          {b.status === "CANCELLED" || b.status === "DECLINED" ? " and status (not the address, since it was " + (b.status === "DECLINED" ? "declined" : "cancelled") + ")" : ", address and status"},
          without logging in.
          Names, phone numbers, notes and prices are not shown.
        </p>
        <CopyLink path={`/booking/${b.shareToken}`} />
      </Card>
      {b.cancelPreview ? (
        <Card>
          <h2 className="mb-2 font-semibold">Cancel</h2>
          <CancelButton
            id={b.id}
            expectedStatus={b.cancelPreview.expectedStatus}
            expectedDeposit={b.cancelPreview.expectedDeposit}
            viewer={user.role}
            depositLabel={formatBRL(b.depositCents)}
          />
        </Card>
      ) : null}
      <Link href={user.role === "CLIENT" ? "/bookings" : "/dashboard"} className="underline">Back</Link>
    </section>
  );
}
