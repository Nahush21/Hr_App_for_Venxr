import { describe, expect, it } from "vitest";
import { formatFileSize, isPolicyCategory, matchesPolicySearch, policyProblem } from "./policies";

const pdf = { type: "application/pdf", size: 200_000 };
const ok = { isNew: true, title: "Leave policy", category: "leave", effectiveDate: "2026-01-01", file: pdf };

describe("policyProblem", () => {
  it("accepts a complete new policy", () => {
    expect(policyProblem(ok)).toBeNull();
  });
  it("needs a title and category only for a new policy", () => {
    expect(policyProblem({ ...ok, title: " " })).toMatch(/title/);
    expect(policyProblem({ ...ok, category: "fun" })).toMatch(/category/);
    expect(policyProblem({ ...ok, isNew: false, title: "", category: "" })).toBeNull();
  });
  it("needs an effective date and a PDF under 10 MB", () => {
    expect(policyProblem({ ...ok, effectiveDate: "" })).toMatch(/takes effect/);
    expect(policyProblem({ ...ok, file: null })).toMatch(/Attach/);
    expect(policyProblem({ ...ok, file: { type: "image/png", size: 10 } })).toMatch(/PDF/);
    expect(policyProblem({ ...ok, file: { type: "application/pdf", size: 11 * 1024 * 1024 } })).toMatch(/10 MB/);
  });
});

describe("search and labels", () => {
  const policy = { title: "Work from home policy", summary: "Days per month", category: "wfh" as const };
  it("matches title, summary and category name in any case", () => {
    expect(matchesPolicySearch(policy, "HOME")).toBe(true);
    expect(matchesPolicySearch(policy, "per month")).toBe(true);
    expect(matchesPolicySearch(policy, "work from")).toBe(true);
    expect(matchesPolicySearch(policy, "gratuity")).toBe(false);
    expect(matchesPolicySearch(policy, "  ")).toBe(true);
  });
  it("knows its categories and formats sizes", () => {
    expect(isPolicyCategory("conduct")).toBe(true);
    expect(isPolicyCategory("payroll")).toBe(false);
    expect(formatFileSize(null)).toBe("PDF");
    expect(formatFileSize(300)).toBe("PDF · 1 KB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("PDF · 2.5 MB");
  });
});
