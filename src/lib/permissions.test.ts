import { describe, expect, it } from "vitest";
import { can } from "./permissions";

const admin = { id: "a1", role: "ADMIN" as const };
const member = { id: "m1", role: "MEMBER" as const };

describe("permission matrix", () => {
  it("only admins see every task", () => {
    expect(can.viewAllTasks(admin)).toBe(true);
    expect(can.viewAllTasks(member)).toBe(false);
  });

  it("members can update only their own tasks", () => {
    expect(can.updateTask(member, { ownerId: "m1" })).toBe(true);
    expect(can.updateTask(member, { ownerId: "someone-else" })).toBe(false);
    expect(can.updateTask(admin, { ownerId: "someone-else" })).toBe(true);
  });

  it("only admins delete", () => {
    expect(can.deleteTask(member)).toBe(false);
    expect(can.deleteTask(admin)).toBe(true);
  });
});
