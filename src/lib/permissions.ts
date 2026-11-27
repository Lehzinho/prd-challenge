// Single permission matrix. Pure functions so they are unit-tested without a DB.
// Mirrors the "Permissions" section of the TRD / specs.
import type { Role } from "./session-token";

type Actor = { id: string; role: Role };
type Owned = { ownerId: string };

export const can = {
  viewAllTasks: (a: Actor) => a.role === "ADMIN",
  readTask: (a: Actor, t: Owned) => a.role === "ADMIN" || t.ownerId === a.id,
  updateTask: (a: Actor, t: Owned) => a.role === "ADMIN" || t.ownerId === a.id,
  deleteTask: (a: Actor) => a.role === "ADMIN",
};

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to do this.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
