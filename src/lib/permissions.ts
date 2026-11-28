// Single permission matrix. Pure functions so they are unit-tested without a DB.
// Mirrors docs/TRD.md §3 and the specs' Permissions sections.
import type { Role } from "./session-token";

type Actor = { id: string; role: Role };

export const can = {
  useClientArea: (a: Actor) => a.role === "CLIENT",
  usePhotographerArea: (a: Actor) => a.role === "PHOTOGRAPHER",
  // Profile, weekly windows and blocked dates: own only (TRD §3).
  editSchedule: (a: Actor, ownerId: string) => a.role === "PHOTOGRAPHER" && a.id === ownerId,
  createBooking: (a: Actor) => a.role === "CLIENT",
  // Accept / decline: the photographer who received the request (TRD §3, spec 04).
  respondToBooking: (a: Actor, b: { photographerId: string }) => a.role === "PHOTOGRAPHER" && b.photographerId === a.id,
  // Spec 09: only the booking's client reviews it (when Completed and once: reviews/rules.ts).
  reviewBooking: (a: Actor, b: { clientId: string }) => a.role === "CLIENT" && b.clientId === a.id,
  // Cancel: the booking's own client or photographer (TRD §3). Which statuses/times is BR7 (refund.ts).
  cancelBooking: (a: Actor, b: { clientId: string; photographerId: string }) =>
    (a.role === "CLIENT" && b.clientId === a.id) || (a.role === "PHOTOGRAPHER" && b.photographerId === a.id),
  // View in app: the booking's client or its photographer (TRD §3).
  viewBooking: (a: Actor, b: { clientId: string; photographerId: string }) =>
    (a.role === "CLIENT" && b.clientId === a.id) || (a.role === "PHOTOGRAPHER" && b.photographerId === a.id),
};

// Where each role lands after login/signup, and where a wrong-role visit is sent (ASSUMPTIONS A11).
export function roleHome(role: Role): "/dashboard" | "/bookings" {
  return role === "PHOTOGRAPHER" ? "/dashboard" : "/bookings";
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to do this.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
