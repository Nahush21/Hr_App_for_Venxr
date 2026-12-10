import { describe, expect, it } from "vitest";
import { presenceSummary, teamTodayScope, toPresenceMap } from "./presence";

const people = [
  { id: "ceo", manager_id: null },
  { id: "lead", manager_id: "ceo" },
  { id: "dev1", manager_id: "lead" },
  { id: "dev2", manager_id: "lead" },
  { id: "intern", manager_id: "dev1" },
  { id: "hr", manager_id: "ceo" },
];

describe("presence", () => {
  it("keeps known statuses only", () => {
    expect(toPresenceMap([{ employee_id: "a", status: "office" }, { employee_id: "b", status: "gone" }])).toEqual({ a: "office" });
    expect(toPresenceMap(null)).toEqual({});
  });

  it("HR and the super-admin see everyone but themselves", () => {
    expect([...teamTodayScope({ id: "hr", role: "admin", manager_id: "ceo" }, people)].sort()).toEqual(["ceo", "dev1", "dev2", "intern", "lead"]);
    expect(teamTodayScope({ id: "x", role: "super_admin", manager_id: null }, people).size).toBe(6);
  });

  it("a manager sees everyone below them", () => {
    expect([...teamTodayScope({ id: "lead", role: "manager", manager_id: "ceo" }, people)].sort()).toEqual(["dev1", "dev2", "intern"]);
  });

  it("an employee sees their manager and teammates (and anyone below them)", () => {
    expect([...teamTodayScope({ id: "dev2", role: "employee", manager_id: "lead" }, people)].sort()).toEqual(["dev1", "lead"]);
    expect([...teamTodayScope({ id: "dev1", role: "employee", manager_id: "lead" }, people)].sort()).toEqual(["dev2", "intern", "lead"]);
  });

  it("a manager with nobody below falls back to their own team", () => {
    expect([...teamTodayScope({ id: "dev2", role: "manager", manager_id: "lead" }, people)].sort()).toEqual(["dev1", "lead"]);
  });
});

describe("presenceSummary", () => {
  it("counts each status, skipping zeros; people without a status are not checked in", () => {
    expect(presenceSummary([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], { a: "office", b: "office", c: "leave" })).toBe(
      "2 in office · 1 on leave · 1 not checked in",
    );
    expect(presenceSummary([], {})).toMatch(/See who/);
  });
});
