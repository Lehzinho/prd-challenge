"use client";

import { useActionState } from "react";
import { createTaskAction } from "@/features/tasks/actions";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";

export function NewTaskForm() {
  const [state, action, pending] = useActionState(createTaskAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Title" name="title" required errors={state?.fieldErrors?.title} />
      <TextArea label="Notes" name="notes" errors={state?.fieldErrors?.notes} />
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Create task"}</Button>
    </form>
  );
}
