"use client";

import { useActionState } from "react";
import { signup } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

const roles = [
  { value: "CLIENT", label: "Client — I want to book a photographer" },
  { value: "PHOTOGRAPHER", label: "Photographer — I take bookings" },
];

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  const roleErrors = state?.fieldErrors?.role;
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Name" name="name" autoComplete="name" defaultValue={state?.values?.name} errors={state?.fieldErrors?.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} errors={state?.fieldErrors?.email} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" errors={state?.fieldErrors?.password} />
      <fieldset className="space-y-2" aria-describedby={roleErrors?.length ? "role-error" : undefined}>
        <legend className="text-sm font-medium">I am a…</legend>
        {roles.map((r) => (
          <label key={r.value} className="flex items-center gap-2 text-sm">
            <input type="radio" name="role" value={r.value} defaultChecked={state?.values?.role === r.value} />
            {r.label}
          </label>
        ))}
        {roleErrors?.length ? <p id="role-error" className="text-sm text-danger">{roleErrors[0]}</p> : null}
      </fieldset>
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
