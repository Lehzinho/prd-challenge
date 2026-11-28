"use client";

import { useActionState } from "react";
import { createReviewAction } from "@/features/reviews/actions";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";

// Spec 09: 1–5 stars as labelled radio buttons (keyboard: arrow keys), optional short text.
export function ReviewForm({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(createReviewAction, undefined);
  if (state?.ok) return <p role="status" className="text-sm text-success">{state.message}</p>;
  const ratingErrors = state?.fieldErrors?.rating;
  return (
    <form action={action} className="space-y-3" noValidate>
      <input type="hidden" name="bookingId" value={bookingId} />
      <fieldset aria-describedby={ratingErrors?.length ? "rating-error" : undefined}>
        <legend className="text-sm font-medium">Your rating</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex items-center gap-1 text-sm">
              <input type="radio" name="rating" value={n} defaultChecked={state?.values?.rating === String(n)} />
              {n} {n === 1 ? "star" : "stars"}
            </label>
          ))}
        </div>
        {ratingErrors?.length ? <p id="rating-error" role="alert" className="text-sm text-danger">{ratingErrors[0]}</p> : null}
      </fieldset>
      <TextArea label="Short review (optional)" name="text" maxLength={500} defaultValue={state?.values?.text} errors={state?.fieldErrors?.text} />
      {state?.message ? <p role="alert" className="text-sm text-danger">{state.message}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Posting…" : "Post review"}</Button>
    </form>
  );
}
