import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSharedBooking } from "@/features/share/service";
import { statusLabel } from "@/features/bookings/labels";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";

// Public share page (PRD §7, AUTH-PUB): anyone with the link, no login. No actions, no phone (DEV-2).
// Outside the (public) group on purpose: that group has a loading.tsx, which starts streaming before
// notFound() runs, so an unknown token would answer 200 instead of a real 404.
export const metadata: Metadata = {
  title: "Shared booking · Lenslink",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await getSharedBooking(token);
  if (!b) notFound();

  const hours = (b.endsAt.getTime() - b.startsAt.getTime()) / 3_600_000;
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <p className="text-sm font-semibold">Lenslink</p>
      <h1 className="text-2xl font-semibold">Photo session with {b.photographerName}</h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-muted">Status</dt>
          <dd><strong>{statusLabel[b.status]}</strong></dd>
          <dt className="text-muted">When</dt>
          <dd>
            {formatDate(localDateOf(b.startsAt))}, {formatTime(b.startsAt)}–{formatTime(b.endsAt)} ({hours}h, São Paulo time)
          </dd>
          <dt className="text-muted">Where</dt>
          <dd>
            {b.address ?? (
              <span className="text-muted">
                Not shown: this session was {b.status === "DECLINED" ? "declined" : "cancelled"}.
              </span>
            )}
          </dd>
        </dl>
      </Card>
      <p className="text-xs text-muted">Shared from Lenslink. Contact details are not shown on this page.</p>
    </main>
  );
}
