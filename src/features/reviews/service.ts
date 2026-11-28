import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, ForbiddenError } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/dal";
import type { ReviewInput } from "./schema";
import { firstName, PUBLIC_REVIEWS_LIMIT, ratingSummary, reviewRefusal, reviewRefusalMessage } from "./rules";

export class ReviewConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReviewConflictError";
  }
}

/** BR14: the booking's client, once Completed, once. The unique bookingId settles a double submit. */
export async function createReview(user: CurrentUser, input: ReviewInput, now = new Date()) {
  const b = await db.booking.findUnique({
    where: { id: input.bookingId },
    select: { clientId: true, status: true, endsAt: true, review: { select: { id: true } } },
  });
  if (!b || !can.reviewBooking(user, b)) throw new ForbiddenError();
  const refusal = reviewRefusal({ ...b, hasReview: !!b.review }, now);
  if (refusal) throw new ReviewConflictError(reviewRefusalMessage[refusal]);
  try {
    await db.review.create({ data: { bookingId: input.bookingId, rating: input.rating, text: input.text }, select: { id: true } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ReviewConflictError(reviewRefusalMessage["already-reviewed"]);
    }
    throw e;
  }
}

/** Public (AUTH-PUB): summary + latest reviews of a photographer, reviewer's first name only (A30). */
export async function getPublicReviews(photographerId: string) {
  const where = { booking: { photographerId } };
  const [all, latest] = await Promise.all([
    db.review.findMany({ where, select: { rating: true } }),
    db.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PUBLIC_REVIEWS_LIMIT,
      select: { id: true, rating: true, text: true, createdAt: true, booking: { select: { client: { select: { name: true } } } } },
    }),
  ]);
  return {
    ...ratingSummary(all.map((r) => r.rating)),
    reviews: latest.map((r) => ({
      id: r.id,
      rating: r.rating,
      text: r.text,
      createdAt: r.createdAt,
      reviewer: firstName(r.booking.client.name),
    })),
  };
}
