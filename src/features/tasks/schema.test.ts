import { describe, expect, it } from "vitest";
import { createTaskSchema, isAllowedTransition, listFiltersSchema } from "./schema";

describe("createTaskSchema", () => {
  it("rejects short titles", () => {
    expect(createTaskSchema.safeParse({ title: "ab" }).success).toBe(false);
  });
  it("trims and drops empty notes", () => {
    const r = createTaskSchema.parse({ title: "  Buy milk  ", notes: "   " });
    expect(r).toEqual({ title: "Buy milk", notes: undefined });
  });
});

describe("listFiltersSchema", () => {
  it("ignores unknown status values from the URL instead of crashing", () => {
    expect(listFiltersSchema.parse({ status: "WHATEVER" }).status).toBeUndefined();
  });
});

describe("isAllowedTransition", () => {
  it("blocks DONE -> TODO and no-op moves", () => {
    expect(isAllowedTransition("DONE", "TODO")).toBe(false);
    expect(isAllowedTransition("TODO", "TODO")).toBe(false);
    expect(isAllowedTransition("TODO", "IN_PROGRESS")).toBe(true);
    expect(isAllowedTransition("DONE", "IN_PROGRESS")).toBe(true);
  });
});
