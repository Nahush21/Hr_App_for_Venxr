import { describe, expect, it } from "vitest";
import { appraisalPeriod, summariseBadges } from "./appraisal";

describe("appraisalPeriod", () => {
  it("defaults to this calendar year and refuses future or junk years", () => {
    expect(appraisalPeriod(undefined, "2026-12-11")).toEqual({ year: 2026, from: "2026-01-01", to: "2026-12-31" });
    expect(appraisalPeriod("2025", "2026-12-11").from).toBe("2025-01-01");
    expect(appraisalPeriod("2027", "2026-12-11").year).toBe(2026);
    expect(appraisalPeriod("abc", "2026-12-11").year).toBe(2026);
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
