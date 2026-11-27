import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

type Base = { label: string; name: string; errors?: string[] };

export function Field({ label, name, errors, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const errId = `${name}-error`;
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <input
        id={name}
        name={name}
        aria-invalid={!!errors?.length}
        aria-describedby={errors?.length ? errId : undefined}
        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
        {...props}
      />
      {errors?.length ? <p id={errId} className="text-sm text-danger">{errors[0]}</p> : null}
    </div>
  );
}

export function TextArea({ label, name, errors, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const errId = `${name}-error`;
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <textarea
        id={name}
        name={name}
        rows={4}
        aria-invalid={!!errors?.length}
        aria-describedby={errors?.length ? errId : undefined}
        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
        {...props}
      />
      {errors?.length ? <p id={errId} className="text-sm text-danger">{errors[0]}</p> : null}
    </div>
  );
}
