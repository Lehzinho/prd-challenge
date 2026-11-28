// Single permission matrix. Pure functions so they are unit-tested without a DB.
// Mirrors docs/TRD.md §3 and the specs' Permissions sections.
import type { Role } from "./session-token";

type Actor = { id: string; role: Role };

export const can = {
  useClientArea: (a: Actor) => a.role === "CLIENT",
  usePhotographerArea: (a: Actor) => a.role === "PHOTOGRAPHER",
  // Profile, weekly windows and blocked dates: own only (TRD §3).
  editSchedule: (a: Actor, ownerId: string) => a.role === "PHOTOGRAPHER" && a.id === ownerId,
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
