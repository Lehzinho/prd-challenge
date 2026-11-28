// Shared shape returned by every server action, consumed by useActionState.
export type FormState =
  | {
      ok?: boolean;
      message?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      values?: Record<string, string>; // re-fills the form after an error (never passwords)
    }
  | undefined;
