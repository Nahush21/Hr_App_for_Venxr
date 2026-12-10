import { describe, expect, it } from "vitest";
import { can } from "./roles";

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

  it("gives employees no elevated capability", () => {
    for (const c of ["configureCompany", "manageEmployees", "manageLeave", "approveRequests", "viewTeam", "awardBadges", "runAppraisalCycle", "rateReports"] as const) {
      expect(can("employee", c)).toBe(false);
    }
  });
});
