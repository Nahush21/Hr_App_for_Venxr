import { describe, expect, it } from "vitest";
import { readFilters } from "./expenses-filter";

describe("readFilters", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("defaults to the current IST month and all statuses", () => {
    expect(readFilters({}, now)).toEqual({ month: "2026-12", status: "all", from: "2026-12-01", to: "2027-01-01" });
  });
  it("ignores bad input", () => {
    expect(readFilters({ month: "2026-13", status: "drop table" }, now)).toMatchObject({ month: "2026-12", status: "all" });
  });
  it("accepts a valid month and status", () => {
    expect(readFilters({ month: "2026-02", status: "paid" }, now)).toEqual({ month: "2026-02", status: "paid", from: "2026-02-01", to: "2026-03-01" });
  });
});
