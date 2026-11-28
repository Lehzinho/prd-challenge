import Link from "next/link";
import { requirePhotographer } from "@/lib/dal";
import { getDashboard } from "@/features/bookings/service";
import { isMonth, monthGrid, shiftMonth } from "@/features/bookings/dashboard";
import { depositLabel, statusLabel } from "@/features/bookings/labels";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { RespondButtons } from "@/components/respond-buttons";
import { CopyLink } from "@/components/copy-link";
import { ResetIcsButton } from "@/components/reset-ics-button";
import { getOwnIcsToken } from "@/features/calendar/service";

const hoursOf = (b: { startsAt: Date; endsAt: Date }) => (b.endsAt.getTime() - b.startsAt.getTime()) / 3_600_000;
const whenOf = (b: { startsAt: Date; endsAt: Date }) =>
  `${formatDate(localDateOf(b.startsAt))}, ${formatTime(b.startsAt)}–${formatTime(b.endsAt)} (${hoursOf(b)}h)`;
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const monthTitle = (month: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

// Spec 04 (Requests) + spec 06 (Upcoming, Calendar, History). All times São Paulo.
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requirePhotographer();
  const { month: rawMonth } = await searchParams;
  const [dash, icsToken] = await Promise.all([
    getDashboard(user, isMonth(rawMonth) ? rawMonth : undefined),
    getOwnIcsToken(user), // spec 10
  ]);
  const { month, requests } = dash;

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Requests</h2>
        {requests.length === 0 ? (
          <p className="text-muted">No requests waiting.</p>
        ) : (
          <ul aria-label="Booking requests" className="divide-y divide-border">
            {requests.map((r) => (
              <li key={r.id} className="space-y-2 py-4" aria-label={`Request from ${r.client.name}, ${whenOf(r)}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/bookings/${r.id}`} className="font-medium hover:underline">
                    {r.client.name} · {whenOf(r)}
                  </Link>
                  <span className="text-sm text-muted">deposit {formatBRL(r.depositCents)} paid</span>
                </div>
                <p className="text-sm">{r.location}</p>
                <p className="whitespace-pre-line text-sm text-muted">{r.note}</p>
                <RespondButtons id={r.id} canAccept={r.canAccept} label={`${r.client.name}, ${whenOf(r)}`} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Upcoming</h2>
        {dash.upcoming.length === 0 ? (
          <p className="text-muted">No confirmed sessions coming up.</p>
        ) : (
          <ul aria-label="Upcoming sessions" className="divide-y divide-border">
            {dash.upcoming.map((b) => (
              <li key={b.id} className="space-y-1 py-3">
                <Link href={`/bookings/${b.id}`} className="font-medium hover:underline">
                  {whenOf(b)} · {b.client.name}
                </Link>
                <p className="text-sm">{b.location}</p>
                <p className="whitespace-pre-line text-sm text-muted">{b.note}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Calendar · {monthTitle(month)}</h2>
          <nav aria-label="Calendar month" className="flex gap-4 text-sm">
            <Link href={`/dashboard?month=${shiftMonth(month, -1)}`} className="underline">← Previous</Link>
            <Link href={`/dashboard?month=${shiftMonth(month, 1)}`} className="underline">Next →</Link>
          </nav>
        </div>
        <div className="overflow-x-auto">
          {/* Explicit role + name: Chromium treated the grid as a layout table and dropped its table semantics. */}
          <table role="table" aria-label={`Calendar, ${monthTitle(month)}`} className="w-full min-w-[640px] table-fixed border-collapse text-xs">
            <caption className="sr-only">Pending and confirmed sessions in {monthTitle(month)}</caption>
            <thead>
              <tr>{WEEKDAY_SHORT.map((d) => <th key={d} scope="col" className="p-1 text-left font-medium text-muted">{d}</th>)}</tr>
            </thead>
            <tbody>
              {monthGrid(month).map((week, i) => (
                <tr key={i}>
                  {week.map((date, j) => {
                    const items = date ? dash.calendar.get(date) ?? [] : [];
                    const isToday = date === dash.today;
                    return (
                      <td key={j} className={`h-20 border border-border p-1 align-top ${date ? "bg-surface" : "bg-bg"}`}
                        aria-current={isToday ? "date" : undefined}>
                        {date ? (
                          <>
                            <span aria-hidden="true" className={isToday ? "rounded bg-primary px-1 font-semibold text-primary-fg" : "text-muted"}>
                              {Number(date.slice(8))}
                            </span>
                            <span className="sr-only">{formatDate(date)}{isToday ? " (today)" : ""}</span>
                            <ul className="mt-1 space-y-1">
                              {items.map((b) => (
                                <li key={b.id}>
                                  <Link href={`/bookings/${b.id}`}
                                    aria-label={`${formatDate(date)} ${formatTime(b.startsAt)}, ${b.client.name}, ${statusLabel[b.shownStatus]}`}
                                    className={`block truncate rounded px-1 hover:underline ${
                                      b.shownStatus === "PENDING" ? "border border-dashed border-warning"
                                        : b.shownStatus === "COMPLETED" ? "text-muted line-through decoration-1" : "bg-bg"
                                    }`}>
                                    {formatTime(b.startsAt)} {b.client.name}
                                    {b.shownStatus === "PENDING" ? <span className="font-semibold text-warning"> · Pending</span> : null}
                                    {b.shownStatus === "COMPLETED" ? <span> · Completed</span> : null}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">History</h2>
        {dash.history.length === 0 ? (
          <p className="text-muted">No past bookings yet.</p>
        ) : (
          <ul aria-label="Booking history" className="divide-y divide-border">
            {dash.history.map((b) => (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline">
                  <span>{whenOf(b)} · {b.client.name}</span>
                  <span className="text-sm">
                    <strong>{statusLabel[b.shownStatus]}</strong> · deposit {formatBRL(b.depositCents)} {depositLabel[b.depositStatus]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Calendar sync</h2>
        {icsToken ? (
          <div className="space-y-3 text-sm">
            <p className="text-muted">
              Subscribe to this private link to see your confirmed sessions in Google Calendar (Other calendars → From URL)
              or Apple Calendar (File → New Calendar Subscription). It shows client name, place and note, never phone numbers or prices.
              Anyone with the link can read it, so keep it private.
            </p>
            <CopyLink path={`/api/calendar/${icsToken}`} />
            <p className="text-muted">
              Running locally? Google cannot reach localhost, so use{" "}
              <a href={`/api/calendar/${icsToken}?download=1`} className="underline">Download .ics</a> and import the file.
            </p>
            <ResetIcsButton />
          </div>
        ) : (
          <p className="text-muted">Save your profile first to get a calendar link.</p>
        )}
      </Card>
    </section>
  );
}
