import { describe, expect, it } from "vitest";
import { describeAccrual, earnedDays, formatDays, istYear, parseAccrual, parseQuota, parseRegularisationLimit, parseWfhLimit, prorate } from "./leave";

describe("prorate", () => {
  // The implementation map's examples: quota 12, year 2026.
  it.each([
    ["joined 10 Jul → 6", "2026-07-10", 6],
    ["joined 20 Jul → 5.5", "2026-07-20", 5.5],
    ["joined on the 15th counts the full month", "2026-07-15", 6],
    ["joined on the 16th counts half the month", "2026-07-16", 5.5],
    ["joined 1 Jan → full quota", "2026-01-01", 12],
    ["joined in an earlier year → full quota", "2024-03-20", 12],
    ["joined 10 Dec → 1", "2026-12-10", 1],
    ["joined 20 Dec → 0.5", "2026-12-20", 0.5],
    ["joining next year → 0", "2027-01-05", 0],
  ])("%s", (_label, joining, expected) => {
    expect(prorate(12, joining, 2026)).toBe(expected);
  });

  it("gives the full quota when the joining date is unknown", () => {
    expect(prorate(12, null, 2026)).toBe(12);
  });

  it("rounds down to the nearest half day", () => {
    // 15 × 9 / 12 = 11.25 → 11
    expect(prorate(15, "2026-04-01", 2026)).toBe(11);
    // 7 × 5.5 / 12 = 3.208… → 3
    expect(prorate(7, "2026-07-20", 2026)).toBe(3);
    // 18 × 4 / 12 = 6 exactly, no float drift
    expect(prorate(18, "2026-09-01", 2026)).toBe(6);
  });
});

describe("parseQuota", () => {
  it("accepts whole and half days", () => {
    expect(parseQuota(" 12 ")).toEqual({ ok: true, value: 12 });
    expect(parseQuota("7.5")).toEqual({ ok: true, value: 7.5 });
    expect(parseQuota("0")).toEqual({ ok: true, value: 0 });
  });

  it("refuses other values", () => {
    for (const bad of ["", "abc", "-1", "7.3", "366", "1e3"]) {
      expect(parseQuota(bad).ok).toBe(false);
    }
  });
});

describe("parseRegularisationLimit", () => {
  it("treats blank as no limit", () => {
    expect(parseRegularisationLimit("")).toEqual({ ok: true, value: null });
  });

  it("accepts 0–31 whole regularisations", () => {
    expect(parseRegularisationLimit(" 3 ")).toEqual({ ok: true, value: 3 });
    expect(parseRegularisationLimit("31")).toEqual({ ok: true, value: 31 });
  });

  it("refuses other values", () => {
    for (const bad of ["1.5", "32", "-1", "three"]) {
      expect(parseRegularisationLimit(bad).ok).toBe(false);
    }
  });
});

describe("parseWfhLimit", () => {
  it("treats blank as no limit", () => {
    expect(parseWfhLimit("  ")).toEqual({ ok: true, value: null });
  });

  it("accepts 0–23 whole days", () => {
    expect(parseWfhLimit("4")).toEqual({ ok: true, value: 4 });
    expect(parseWfhLimit("0")).toEqual({ ok: true, value: 0 });
  });

  it("refuses other values", () => {
    for (const bad of ["2.5", "24", "-1", "four"]) {
      expect(parseWfhLimit(bad).ok).toBe(false);
    }
  });
});

describe("formatDays", () => {
  it("uses the singular only for exactly one day", () => {
    expect(formatDays(1)).toBe("1 day");
    expect(formatDays(0.5)).toBe("0.5 days");
    expect(formatDays(6)).toBe("6 days");
    expect(formatDays(1.5)).toBe("1.5 days");
  });
});

describe("istYear", () => {
  it("switches year at midnight IST, not UTC", () => {
    expect(istYear(new Date("2026-12-31T18:00:00Z"))).toBe(2026); // 23:30 IST
    expect(istYear(new Date("2026-12-31T18:31:00Z"))).toBe(2027); // 00:01 IST
  });
});

describe("earned leave", () => {
  it("earns per block of days worked, up to the yearly cap (AC-M2-21)", () => {
    expect(earnedDays(29, 30, 1, 12)).toBe(0);
    expect(earnedDays(30, 30, 1, 12)).toBe(1);
    expect(earnedDays(95, 30, 1, 12)).toBe(3);
    expect(earnedDays(60, 20, 1.5, 12)).toBe(4.5);
    expect(earnedDays(400, 30, 1, 12)).toBe(12);
  });
  it("parses and describes the rule", () => {
    expect(parseAccrual("1", "30")).toEqual({ ok: true, earn: 1, per: 30 });
    expect(parseAccrual("0.5", "15")).toEqual({ ok: true, earn: 0.5, per: 15 });
    expect(parseAccrual("0", "30").ok).toBe(false);
    expect(parseAccrual("1.3", "30").ok).toBe(false);
    expect(parseAccrual("1", "0").ok).toBe(false);
    expect(parseAccrual("1", "2.5").ok).toBe(false);
    expect(describeAccrual(1, 30)).toBe("1 day per 30 days worked");
  });
});
