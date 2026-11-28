// Spec 09: pure rules for reviews.
import type { BookingStatus } from "@prisma/client";
import { displayStatus } from "@/features/bookings/dashboard";

export type ReviewRefusal = "not-completed" | "already-reviewed";

/** BR14: the booking's client may review once the session is Completed (A27), and only once. */
export function reviewRefusal(b: { status: BookingStatus; endsAt: Date; hasReview: boolean }, now: Date): ReviewRefusal | null {
  if (displayStatus(b.status, b.endsAt, now) !== "COMPLETED") return "not-completed";
  if (b.hasReview) return "already-reviewed";
  return null;
}

export const reviewRefusalMessage: Record<ReviewRefusal, string> = {
  "not-completed": "You can review once the session has taken place.",
  "already-reviewed": "You already reviewed this session.",
};

/** A30: only the first word of the reviewer's name is shown publicly. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** A30: average with one decimal (null when there are no reviews) and the count. */
export function ratingSummary(ratings: number[]): { average: number | null; count: number } {
  if (ratings.length === 0) return { average: null, count: 0 };
  const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return { average: Math.round(avg * 10) / 10, count: ratings.length };
}

export const PUBLIC_REVIEWS_LIMIT = 20; // A30
