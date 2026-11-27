"use client";

import { useActionState } from "react";
import { updateStatusAction } from "@/features/tasks/actions";
import { TASK_STATUSES, type TaskStatus } from "@/features/tasks/schema";

export function StatusSelect({ id, status }: { id: string; status: TaskStatus }) {
  const [state, action, pending] = useActionState(updateStatusAction, undefined);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="status"
        defaultValue={status}
        disabled={pending}
        aria-label="Change status"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="rounded-md border border-border bg-surface px-2 py-1"
      >
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>
        ))}
      </select>
      {state?.message ? <span role="alert" className="text-xs text-danger">{state.message}</span> : null}
    </form>
  );
}
