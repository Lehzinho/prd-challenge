"use client";

import { useActionState, useState } from "react";
import { cancelAction } from "@/features/bookings/actions";
import { Button } from "@/components/ui/button";

type Props = {
  id: string;
  /** What the user is shown; sent back so the server refuses if it changed (BR8, A25). */
  expectedStatus: "PENDING" | "CONFIRMED";
  expectedDeposit: "REFUNDED" | "FORFEITED";
  viewer: "CLIENT" | "PHOTOGRAPHER";
  depositLabel: string;
};

function outcomeText({ expectedDeposit, viewer, depositLabel }: Props) {
  if (viewer === "PHOTOGRAPHER") return `The client gets a full refund of ${depositLabel}.`;
  return expectedDeposit === "REFUNDED"
    ? `You get a full refund of ${depositLabel}.`
    : `This is less than 48 hours before the session: the deposit of ${depositLabel} is not refunded.`;
}

// Spec 05: shows the refund outcome before confirming (A25).
export function CancelButton(props: Props) {
  const [state, action, pending] = useActionState(cancelAction, undefined);
  const [confirming, setConfirming] = useState(false);

  if (state?.ok) return <p role="status" className="text-sm text-success">{state.message}</p>;

  return (
    <div className="space-y-2">
      {confirming ? (
        <form action={action} className="space-y-2">
          <input type="hidden" name="id" value={props.id} />
          <input type="hidden" name="expectedStatus" value={props.expectedStatus} />
          <input type="hidden" name="expectedDeposit" value={props.expectedDeposit} />
          <p className={`text-sm ${props.expectedDeposit === "FORFEITED" ? "font-medium text-warning" : ""}`}>
            {outcomeText(props)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>{pending ? "Cancelling…" : "Confirm cancel"}</Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Keep booking</Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="ghost" onClick={() => setConfirming(true)}>Cancel booking</Button>
      )}
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
    </div>
  );
}
