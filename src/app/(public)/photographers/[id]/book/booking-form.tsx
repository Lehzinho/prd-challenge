"use client";

import { useActionState } from "react";
import { createBookingAction } from "@/features/bookings/actions";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";

type Props = { photographerId: string; startsAt: string; lengthMinutes: number; depositLabel: string };

export function BookingForm({ photographerId, startsAt, lengthMinutes, depositLabel }: Props) {
  const [state, action, pending] = useActionState(createBookingAction, undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="photographerId" value={photographerId} />
      <input type="hidden" name="startsAt" value={startsAt} />
      <input type="hidden" name="lengthMinutes" value={lengthMinutes} />

      <Field label="Shoot location (address)" name="location" defaultValue={v?.location} errors={e?.location} />
      <TextArea label="Note: type of shoot, number of people" name="note" defaultValue={v?.note} errors={e?.note} />
      <Field label="Your phone" name="clientPhone" type="tel" autoComplete="tel" placeholder="+55 11 98765-4321"
        defaultValue={v?.clientPhone} errors={e?.clientPhone} />
      <p className="text-xs text-muted">Shared with the photographer and used for a reminder by text message.</p>
      <p className="text-xs text-muted">
        Your booking gets a private link you can send to family, a venue or a planner. Anyone with it sees the
        photographer, date, time, address and status; not your phone or this note.
      </p>

      <fieldset className="space-y-3 rounded-md border border-border p-4">
        <legend className="px-1 text-sm font-medium">Deposit payment (simulated)</legend>
        <p className="text-xs text-muted">
          Demo only, nothing is charged and card details are not stored. Use 4242 4242 4242 4242 to succeed or
          4000 0000 0000 0002 to see a decline.
        </p>
        <Field label="Card number" name="cardNumber" inputMode="numeric" autoComplete="cc-number" errors={e?.cardNumber} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Expiry (MM/YY)" name="cardExpiry" autoComplete="cc-exp" placeholder="12/29" errors={e?.cardExpiry} />
          <Field label="CVC" name="cardCvc" inputMode="numeric" autoComplete="cc-csc" errors={e?.cardCvc} />
        </div>
      </fieldset>

      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
      {e && !state?.message ? <p role="alert" className="text-sm text-danger">Please fix the fields above.</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending request…" : `Pay ${depositLabel} deposit and send request`}
      </Button>
    </form>
  );
}
