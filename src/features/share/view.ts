// BR10 / spec 07: what a person holding the share link may see. Pure.
import type { BookingStatus } from "@prisma/client";
import { displayStatus } from "@/features/bookings/dashboard";

export type ShareRow = {
  status: BookingStatus;
  startsAt: Date;
  endsAt: Date;
  location: string;
  photographer: { name: string };
};

export type PublicBookingView = {
  photographerName: string;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus; // COMPLETED derived (A27)
  /** Null when cancelled or declined (DEV-3). */
  address: string | null;
};

/** Builds the public view field by field, so nothing else can slip through (DEV-2, A4, A28). */
export function toPublicView(row: ShareRow, now: Date): PublicBookingView {
  const hidden = row.status === "CANCELLED" || row.status === "DECLINED";
  return {
    photographerName: row.photographer.name,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: displayStatus(row.status, row.endsAt, now),
    address: hidden ? null : row.location,
  };
}
