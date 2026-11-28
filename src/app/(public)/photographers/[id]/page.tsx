import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicProfile, SLOT_DAYS } from "@/features/profiles/service";
import { formatBRL } from "@/lib/money";
import { addDays, formatDate, formatMonthYear, formatTime, isLocalDate, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { Stars } from "@/components/stars";
import { getPublicReviews } from "@/features/reviews/service";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ length?: string; from?: string }>;
};

// Public (AUTH-PUB, A1). Shows free slots only (A2, BR11).
export default async function PhotographerProfilePage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await getPublicProfile(id, {
    length: sp.length ? Number(sp.length) : undefined,
    // No booking horizon (TIME-2); the year cap only rejects nonsense input that breaks date maths.
    from: isLocalDate(sp.from) && sp.from < "9000-01-01" ? sp.from : undefined,
  });
  if (!data) notFound(); // B1: incomplete or unknown profile
  const reviews = await getPublicReviews(data.id); // spec 09

  const { profile } = data;
  const href = (q: { length?: number; from?: string }) =>
    `/photographers/${data.id}?length=${q.length ?? data.length}&from=${q.from ?? data.from}`;
  const prevFrom = addDays(data.from, -SLOT_DAYS);
  const canGoBack = data.from > data.today;

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{data.name}</h1>
        <p className="text-muted">{profile.city} · {formatBRL(profile.hourlyRateCents)} / hour</p>
        <p className="text-sm">
          {reviews.average === null ? (
            "No reviews yet"
          ) : (
            <>
              <span className="sr-only">Average rating </span>
              <span aria-hidden="true">★ </span>
              {reviews.average.toFixed(1)} · {reviews.count} {reviews.count === 1 ? "review" : "reviews"}
            </>
          )}
        </p>
      </header>
      <p className="whitespace-pre-line">{profile.bio}</p>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Available times</h2>
        <nav aria-label="Session length" className="flex flex-wrap gap-2 text-sm">
          {profile.sessionLengths.map((m) => (
            <Link
              key={m}
              href={href({ length: m })}
              aria-current={m === data.length ? "true" : undefined}
              className={`rounded-md border border-border px-3 py-1 ${m === data.length ? "bg-primary text-primary-fg" : "bg-surface"}`}
            >
              {m / 60}h
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted">Times are São Paulo time (UTC−3). Pick a time to request it; you pay a 30% deposit.</p>

        <div className="flex items-center justify-between text-sm">
          {canGoBack ? (
            <Link href={href({ from: prevFrom < data.today ? data.today : prevFrom })} className="underline">← Previous week</Link>
          ) : <span />}
          <Link href={href({ from: addDays(data.from, SLOT_DAYS) })} className="underline">Next week →</Link>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2">
          {data.days.map((day) => (
            <li key={day.date}>
              <Card>
                <h3 className="font-medium">{formatDate(day.date)}</h3>
                {day.slots.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">No free times</p>
                ) : (
                  <ul aria-label={`Free times on ${formatDate(day.date)}`} className="mt-2 flex flex-wrap gap-2 text-sm">
                    {day.slots.map((s) => (
                      <li key={s.toISOString()}>
                        <Link
                          href={`/photographers/${data.id}/book?start=${encodeURIComponent(s.toISOString())}&length=${data.length}`}
                          className="block rounded-md border border-border px-2 py-1 hover:bg-bg focus-visible:outline-2 focus-visible:outline-primary"
                          aria-label={`Book ${formatDate(day.date)} at ${formatTime(s)}`}
                        >
                          {formatTime(s)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Reviews</h2>
        {reviews.reviews.length === 0 ? (
          <p className="text-muted">No reviews yet.</p>
        ) : (
          <ul aria-label="Reviews" className="space-y-3">
            {reviews.reviews.map((r) => (
              <li key={r.id}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <Stars rating={r.rating} />
                    <span className="text-muted">
                      {r.reviewer} · {formatMonthYear(localDateOf(r.createdAt))}
                    </span>
                  </div>
                  {r.text ? <p className="mt-2 whitespace-pre-line text-sm">{r.text}</p> : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
