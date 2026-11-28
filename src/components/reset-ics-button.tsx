"use client";

import { useActionState, useState } from "react";
import { resetIcsTokenAction } from "@/features/calendar/actions";
import { Button } from "@/components/ui/button";

// Spec 10 (A31): replace the feed token. Asks once, because existing subscriptions stop updating.
export function ResetIcsButton() {
  const [state, action, pending] = useActionState(resetIcsTokenAction, undefined);
  const [confirming, setConfirming] = useState(false);
  if (state?.ok) return <p role="status" className="text-sm text-success">{state.message}</p>;
  return confirming ? (
    <form action={action} className="flex flex-wrap items-center gap-2 text-sm">
      <span>Calendars subscribed to the current link will stop updating.</span>
      <Button type="submit" variant="ghost" disabled={pending}>{pending ? "Resetting…" : "Confirm reset"}</Button>
      <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Keep link</Button>
      {state?.message ? <p role="alert" className="w-full text-danger">{state.message}</p> : null}
    </form>
  ) : (
    <Button type="button" variant="ghost" onClick={() => setConfirming(true)}>Reset link</Button>
  );
}
