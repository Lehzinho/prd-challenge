"use client";

import { useActionState, useState } from "react";
import { respondAction } from "@/features/bookings/actions";
import { Button } from "@/components/ui/button";

// Spec 04: Accept / Decline for one PENDING request. Decline asks once more (A24).
export function RespondButtons({ id, canAccept, label }: { id: string; canAccept: boolean; label: string }) {
  const [state, action, pending] = useActionState(respondAction, undefined);
  const [confirming, setConfirming] = useState(false);

  if (state?.ok) return <p role="status" className="text-sm text-success">{state.message}</p>;

  return (
    <div className="space-y-2">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        {canAccept ? (
          <Button type="submit" name="action" value="accept" disabled={pending} aria-label={`Accept ${label}`}>
            Accept
          </Button>
        ) : (
          <span className="text-sm text-warning"><strong>Overdue:</strong> the start time has passed, so it can no longer be accepted.</span>
        )}
        {confirming ? (
          <>
            <span className="text-sm">Decline this request? The client gets a full refund.</span>
            <Button type="submit" name="action" value="decline" variant="ghost" disabled={pending}
              aria-label={`Confirm decline ${label}`}>
              Confirm decline
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Keep</Button>
          </>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Decline ${label}`}>
            Decline
          </Button>
        )}
      </form>
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
    </div>
  );
}
