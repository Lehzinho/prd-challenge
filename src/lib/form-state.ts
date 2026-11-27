// Shared shape returned by every server action, consumed by useActionState.
export type FormState =
  | {
      ok?: boolean;
      message?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | undefined;
