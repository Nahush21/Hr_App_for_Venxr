import { describe, expect, it } from "vitest";
import {
  cycleLabel,
  cycleState,
  fyHalfOf,
  halfPeriod,
  inCycle,
  parseRatingLabels,
  parseReview,
  participantsLabel,
  ratingLabel,
  schedulableHalves,
  summariseBadges,
  windowEnd,
} from "./appraisal";

describe("financial-year halves", () => {
  it("puts April–September in H1 and October–March in H2 of the year that started in April", () => {
    expect(fyHalfOf("2026-04-01")).toEqual({ fy: 2026, half: "H1" });
    expect(fyHalfOf("2026-09-30")).toEqual({ fy: 2026, half: "H1" });
    expect(fyHalfOf("2026-12-11")).toEqual({ fy: 2026, half: "H2" });
    expect(fyHalfOf("2027-03-31")).toEqual({ fy: 2026, half: "H2" });
  });
  it("gives each half's dates and a readable name", () => {
    expect(halfPeriod(2026, "H1")).toEqual({ from: "2026-04-01", to: "2026-09-30" });
    expect(halfPeriod(2026, "H2")).toEqual({ from: "2026-10-01", to: "2027-03-31" });
    expect(cycleLabel(2026, "H2")).toBe("H2 FY 2026-27 (Oct–Mar)");
    expect(cycleLabel(2099, "H1")).toBe("H1 FY 2099-00 (Apr–Sep)");
  });
  it("offers the half just ended, this one and the next", () => {
    expect(schedulableHalves("2026-12-11")).toEqual([
      { fy: 2026, half: "H1" },
      { fy: 2026, half: "H2" },
      { fy: 2027, half: "H1" },
    ]);
    expect(schedulableHalves("2026-05-01")[0]).toEqual({ fy: 2025, half: "H2" });
  });
});

describe("cycleState", () => {
  const c = { status: "scheduled" as const, review_from: "2027-03-01", review_to: "2027-03-31" };
  it("follows the review window until HR closes the cycle", () => {
    expect(cycleState(c, "2027-02-28")).toBe("upcoming");
    expect(cycleState(c, "2027-03-01")).toBe("open");
    expect(cycleState(c, "2027-03-31")).toBe("open");
    expect(cycleState(c, "2027-04-01")).toBe("ended");
    expect(cycleState({ ...c, status: "closed" }, "2027-03-15")).toBe("closed");
  });
});

describe("windowEnd", () => {
  it("makes a week or a month of at most 31 days", () => {
    expect(windowEnd("2027-03-01", "week")).toBe("2027-03-07");
    expect(windowEnd("2027-03-01", "month")).toBe("2027-03-31");
    expect(windowEnd("2027-02-01", "month")).toBe("2027-02-28");
    expect(windowEnd("2027-01-31", "month")).toBe("2027-03-02");
  });
});

describe("parseReview", () => {
  it("needs a 1–5 rating and a few lines", () => {
    expect(parseReview("4", "  Shipped the leave module.  ")).toEqual({ ok: true, rating: 4, comment: "Shipped the leave module." });
    expect(parseReview("6", "Shipped the leave module.").ok).toBe(false);
    expect(parseReview("", "Shipped the leave module.").ok).toBe(false);
    expect(parseReview("3", "Fine").ok).toBe(false);
  });
});

describe("summariseBadges", () => {
  it("counts each badge, most-given first", () => {
    expect(
      summariseBadges([
        { badge_name: "Bright idea", icon: "lightbulb" },
        { badge_name: "Team player", icon: "handshake" },
        { badge_name: "Team player", icon: "handshake" },
      ]),
    ).toEqual([
      { name: "Team player", icon: "handshake", count: 2 },
      { name: "Bright idea", icon: "lightbulb", count: 1 },
    ]);
  });
});

describe("participants and rating labels", () => {
  const cycle = { fy_start: 2026, half: "H2" as const, departments: ["Engineering"] };
  const dev = { role: "employee", joining_date: "2024-01-01", department: "Engineering" };

  it("includes only the chosen departments, people who joined in time, and never the super-admin", () => {
    expect(inCycle(cycle, dev)).toBe(true);
    expect(inCycle(cycle, { ...dev, department: "Product" })).toBe(false);
    expect(inCycle(cycle, { ...dev, department: null })).toBe(false);
    expect(inCycle({ ...cycle, departments: null }, { ...dev, department: null })).toBe(true);
    expect(inCycle(cycle, { ...dev, joining_date: "2027-04-01" })).toBe(false);
    expect(inCycle(cycle, { ...dev, joining_date: null })).toBe(false);
    expect(inCycle({ ...cycle, departments: null }, { ...dev, role: "super_admin" })).toBe(false);
  });

  it("describes who takes part", () => {
    expect(participantsLabel(null)).toBe("Everyone");
    expect(participantsLabel(["Engineering"])).toBe("Engineering");
    expect(participantsLabel(["Design", "Engineering", "Product"])).toBe("Design, Engineering and Product");
  });

  it("uses the cycle's names for ratings, with defaults", () => {
    expect(ratingLabel(["Poor", "Fair", "Good", "Great", "Stellar"], 5)).toBe("Stellar");
    expect(ratingLabel(null, 3)).toBe("Meets expectations");
  });

  it("needs five names of up to 40 characters", () => {
    expect(parseRatingLabels([" Poor ", "Fair", "Good", "Great", "Stellar"])).toEqual({ ok: true, labels: ["Poor", "Fair", "Good", "Great", "Stellar"] });
    expect(parseRatingLabels(["Poor", "", "Good", "Great", "Stellar"]).ok).toBe(false);
    expect(parseRatingLabels(["a", "b", "c"]).ok).toBe(false);
    expect(parseRatingLabels(["x".repeat(41), "b", "c", "d", "e"]).ok).toBe(false);
  });
});
