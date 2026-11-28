"use client";

import { useActionState } from "react";
import { addBlockedDateAction, addWindowAction } from "@/features/availability/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { formatMinute, WEEKDAYS } from "@/lib/time";

const selectClass = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm";

function Select({ label, name, options, defaultValue, errors }: {
  label: string;
  name: string;
  options: { value: number; label: string }[];
  defaultValue: number;
  errors?: string[];
}) {
  const errId = `${name}-error`;
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <select id={name} name={name} defaultValue={defaultValue} className={selectClass}
        aria-invalid={!!errors?.length} aria-describedby={errors?.length ? errId : undefined}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {errors?.length ? <p id={errId} className="text-sm text-danger">{errors[0]}</p> : null}
    </div>
  );
}

const hours = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: from + i, label: formatMinute((from + i) * 60) }));

export function AddWindowForm() {
  const [state, action, pending] = useActionState(addWindowAction, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4 sm:items-end" noValidate>
      <Select label="Day" name="weekday" defaultValue={1} errors={state?.fieldErrors?.weekday}
        options={WEEKDAYS.map((d, i) => ({ value: i, label: d }))} />
      <Select label="From" name="startHour" defaultValue={9} errors={state?.fieldErrors?.startHour} options={hours(0, 23)} />
      <Select label="To" name="endHour" defaultValue={17} errors={state?.fieldErrors?.endHour} options={hours(1, 24)} />
      <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add window"}</Button>
      {state?.ok ? <p role="status" className="text-sm text-success sm:col-span-4">{state.message}</p> : null}
      {state?.fieldErrors ? <p role="alert" className="text-sm text-danger sm:col-span-4">{Object.values(state.fieldErrors).flat()[0]}</p> : null}
    </form>
  );
}

export function BlockDateForm() {
  const [state, action, pending] = useActionState(addBlockedDateAction, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4 sm:items-end" noValidate>
      <div className="sm:col-span-3">
        <Field label="Date to block" name="date" type="date" errors={state?.fieldErrors?.date} />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Blocking…" : "Block date"}</Button>
      {state?.ok ? <p role="status" className="text-sm text-success sm:col-span-4">{state.message}</p> : null}
      {state?.fieldErrors ? <p role="alert" className="text-sm text-danger sm:col-span-4">{Object.values(state.fieldErrors).flat()[0]}</p> : null}
    </form>
  );
}
