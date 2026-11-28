"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/features/profiles/actions";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";

const LENGTHS = [60, 120, 180, 240];

type Values = { name: string; city: string; bio: string; hourlyRate: string; sessionLengths: string };

export function ProfileForm({ initial }: { initial: Values }) {
  const [state, action, pending] = useActionState(saveProfileAction, undefined);
  const v = (state?.values ?? initial) as Values;
  const chosen = new Set(v.sessionLengths.split(",").filter(Boolean).map(Number));
  const lengthErrors = state?.fieldErrors?.sessionLengths;
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Name" name="name" autoComplete="name" defaultValue={v.name} errors={state?.fieldErrors?.name} />
      <Field label="City" name="city" defaultValue={v.city} errors={state?.fieldErrors?.city} />
      <TextArea label="Bio" name="bio" defaultValue={v.bio} errors={state?.fieldErrors?.bio} />
      <Field
        label="Hourly rate (R$)"
        name="hourlyRate"
        inputMode="decimal"
        placeholder="250,00"
        defaultValue={v.hourlyRate}
        errors={state?.fieldErrors?.hourlyRate}
      />
      <fieldset className="space-y-2" aria-describedby={lengthErrors?.length ? "sessionLengths-error" : undefined}>
        <legend className="text-sm font-medium">Session lengths offered</legend>
        <div className="flex flex-wrap gap-4">
          {LENGTHS.map((m) => (
            <label key={m} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="sessionLengths" value={m} defaultChecked={chosen.has(m)} />
              {m / 60} {m === 60 ? "hour" : "hours"}
            </label>
          ))}
        </div>
        {lengthErrors?.length ? <p id="sessionLengths-error" className="text-sm text-danger">{lengthErrors[0]}</p> : null}
      </fieldset>
      {state?.ok ? <p role="status" className="text-sm text-success">{state.message}</p> : null}
      {state && !state.ok && state.fieldErrors ? (
        <p role="alert" className="text-sm text-danger">Please fix the fields above.</p>
      ) : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button>
    </form>
  );
}
