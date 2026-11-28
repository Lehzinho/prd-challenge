"use client";

import { useActionState } from "react";
import { login } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" errors={state?.fieldErrors?.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" errors={state?.fieldErrors?.password} />
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
