import { describe, expect, it } from "vitest";
import { can, canRegulariseFor, regularisesOthers } from "./roles";

describe("can", () => {
  it("lets only the super-admin configure the company", () => {
    expect(can("super_admin", "configureCompany")).toBe(true);
    expect(can("admin", "configureCompany")).toBe(false);
  });

  it("lets managers approve but not manage employees", () => {
    expect(can("manager", "approveRequests")).toBe(true);
    expect(can("manager", "manageEmployees")).toBe(false);
  });

  it("lets only HR set up leave", () => {
    expect(can("admin", "manageLeave")).toBe(true);
    expect(can("super_admin", "manageLeave")).toBe(true);
    expect(can("manager", "manageLeave")).toBe(false);
  });

  it("gives HR execs the same rights as HR", () => {
    for (const c of ["manageEmployees", "manageLeave", "approveRequests", "viewTeam", "awardBadges", "runAppraisalCycle"] as const) {
      expect(can("hr_exec", c)).toBe(can("admin", c));
    }
    expect(can("hr_exec", "configureCompany")).toBe(false);
  });

  it("lets HR admin manage roles and the founder as the super-admin does, but not HR exec", () => {
    expect(can("super_admin", "manageRoles")).toBe(true);
    expect(can("admin", "manageRoles")).toBe(true);
    expect(can("hr_exec", "manageRoles")).toBe(false);
    expect(can("manager", "manageRoles")).toBe(false);
  });

  it("gives employees no elevated capability", () => {
    for (const c of ["configureCompany", "manageEmployees", "manageLeave", "approveRequests", "viewTeam", "awardBadges", "runAppraisalCycle", "rateReports"] as const) {
      expect(can("employee", c)).toBe(false);
    }
  });
});

describe("canRegulariseFor", () => {
  const sa = { id: "sa", role: "super_admin" as const };
  const hr = { id: "hr", role: "admin" as const };
  const hr2 = { id: "hr2", role: "admin" as const };
  const exec = { id: "ex", role: "hr_exec" as const };
  const exec2 = { id: "ex2", role: "hr_exec" as const };
  const mgr = { id: "mg", role: "manager" as const };
  const emp = { id: "em", role: "employee" as const };
  const founder = { id: "fo", role: "manager" as const, is_founder: true };

  it("sends HR's days to the super-admin or the founder only", () => {
    expect(canRegulariseFor(sa, hr)).toBe(true);
    expect(canRegulariseFor(founder, hr)).toBe(true);
    expect(canRegulariseFor(hr2, hr)).toBe(false);
    expect(canRegulariseFor(exec, hr)).toBe(false);
  });

  it("sends an HR exec's days to HR or the super-admin", () => {
    expect(canRegulariseFor(hr, exec)).toBe(true);
    expect(canRegulariseFor(sa, exec)).toBe(true);
    expect(canRegulariseFor(exec2, exec)).toBe(false);
    expect(canRegulariseFor(founder, exec)).toBe(false);
  });

  it("sends managers' and employees' days to HR, HR execs or the super-admin", () => {
    for (const target of [mgr, emp]) {
      expect(canRegulariseFor(hr, target)).toBe(true);
      expect(canRegulariseFor(exec, target)).toBe(true);
      expect(canRegulariseFor(sa, target)).toBe(true);
      expect(canRegulariseFor(founder, target)).toBe(false);
      expect(canRegulariseFor(mgr, target)).toBe(false);
    }
  });

  it("never allows your own day or the super-admin's", () => {
    expect(canRegulariseFor(hr, hr)).toBe(false);
    expect(canRegulariseFor({ ...founder, role: "admin" }, { id: "fo", role: "admin" })).toBe(false);
    expect(canRegulariseFor(hr, sa)).toBe(false);
  });

  it("knows who regularises anyone at all", () => {
    expect([sa, hr, exec, founder].every(regularisesOthers)).toBe(true);
    expect([mgr, emp].some(regularisesOthers)).toBe(false);
  });
});
