import { requirePhotographer } from "@/lib/dal";
import { getOwnAvailability } from "@/features/availability/service";
import { removeBlockedDateAction, removeWindowAction } from "@/features/availability/actions";
import { formatDate, formatMinute, WEEKDAYS } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { AddWindowForm, BlockDateForm } from "./forms";

export default async function AvailabilityPage() {
  const user = await requirePhotographer();
  const { windows, blockedDates } = await getOwnAvailability(user);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Availability</h1>
      <p className="text-sm text-muted">All times are São Paulo time (UTC−3).</p>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Weekly hours</h2>
        {windows.length === 0 ? (
          <p className="text-muted">No weekly hours yet. Clients cannot book you until you add some.</p>
        ) : (
          <ul className="divide-y divide-border">
            {windows.map((w) => (
              <li key={w.id} className="flex items-center justify-between py-2 text-sm">
                <span>{WEEKDAYS[w.weekday]} · {formatMinute(w.startMinute)}–{formatMinute(w.endMinute)}</span>
                <form action={removeWindowAction}>
                  <input type="hidden" name="id" value={w.id} />
                  <button type="submit" className="text-danger hover:underline"
                    aria-label={`Remove ${WEEKDAYS[w.weekday]} ${formatMinute(w.startMinute)}–${formatMinute(w.endMinute)}`}>
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-border pt-4"><AddWindowForm /></div>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Blocked dates</h2>
        {blockedDates.length === 0 ? (
          <p className="text-muted">No upcoming blocked dates.</p>
        ) : (
          <ul className="divide-y divide-border">
            {blockedDates.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2 text-sm">
                <span>{formatDate(b.date)} ({b.date})</span>
                <form action={removeBlockedDateAction}>
                  <input type="hidden" name="id" value={b.id} />
                  <button type="submit" className="text-danger hover:underline" aria-label={`Unblock ${b.date}`}>
                    Unblock
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-border pt-4"><BlockDateForm /></div>
      </Card>
    </section>
  );
}
