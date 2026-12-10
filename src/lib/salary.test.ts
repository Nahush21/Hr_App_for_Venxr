import { describe, expect, it } from "vitest";
import {
  canViewSalaryAndPayslips,
  formatPayMonth,
  grossMonthlySalary,
  isPayslipWindowOpen,
  netMonthlySalary,
  parseNonNegativeMoney,
} from "./salary";

describe("isPayslipWindowOpen (IST 25th..5th)", () => {
  it("opens on days 25..31 and 1..5", () => {
    expect(isPayslipWindowOpen("2026-11-25")).toBe(true);
    expect(isPayslipWindowOpen("2026-11-30")).toBe(true);
    expect(isPayslipWindowOpen("2026-12-31")).toBe(true);
    expect(isPayslipWindowOpen("2026-12-01")).toBe(true);
    expect(isPayslipWindowOpen("2026-12-05")).toBe(true);
  });

  it("closes on days 6..24", () => {
    expect(isPayslipWindowOpen("2026-12-06")).toBe(false);
    expect(isPayslipWindowOpen("2026-12-11")).toBe(false);
    expect(isPayslipWindowOpen("2026-12-15")).toBe(false);
    expect(isPayslipWindowOpen("2026-11-24")).toBe(false);
  });

  it("respects IST boundaries from UTC Date objects", () => {
    // 2026-11-24T18:31:00Z is 2026-11-25 00:01 IST -> open
    expect(isPayslipWindowOpen(new Date("2026-11-24T18:31:00Z"))).toBe(true);
    // 2026-12-05T18:31:00Z is 2026-12-06 00:01 IST -> closed
    expect(isPayslipWindowOpen(new Date("2026-12-05T18:31:00Z"))).toBe(false);
  });
});

describe("canViewSalaryAndPayslips", () => {
  it("allows super_admin and admin (HR) on any profile on any date", () => {
    expect(canViewSalaryAndPayslips("super_admin", "hr-1", "emp-2", "2026-12-11")).toBe(true);
    expect(canViewSalaryAndPayslips("admin", "hr-2", "emp-2", "2026-12-11")).toBe(true);
    expect(canViewSalaryAndPayslips("admin", "hr-2", "hr-2", "2026-12-11")).toBe(true);
  });

  it("restricts employees and managers to their own profile during days 25..5", () => {
    expect(canViewSalaryAndPayslips("employee", "emp-1", "emp-1", "2026-12-11")).toBe(false);
    expect(canViewSalaryAndPayslips("employee", "emp-1", "emp-1", "2026-12-26")).toBe(true);
    expect(canViewSalaryAndPayslips("employee", "emp-1", "emp-2", "2026-12-26")).toBe(false);
    expect(canViewSalaryAndPayslips("manager", "mgr-1", "emp-1", "2026-12-26")).toBe(false);
    expect(canViewSalaryAndPayslips("manager", "mgr-1", "mgr-1", "2026-12-04")).toBe(true);
  });
});

describe("salary calculations and formatting", () => {
  it("computes gross and net from breakdown or monthly CTC", () => {
    expect(
      grossMonthlySalary({ monthly_ctc: 95000, basic_pay: 50000, hra: 25000, allowances: 20000 }),
    ).toBe(95000);
    expect(
      netMonthlySalary({ monthly_ctc: 95000, basic_pay: 50000, hra: 25000, allowances: 20000, deductions: 3800 }),
    ).toBe(91200);
    expect(
      netMonthlySalary({ monthly_ctc: 60000, basic_pay: 0, hra: 0, allowances: 0, deductions: 2000 }),
    ).toBe(58000);
  });

  it("formats pay month and validates money input", () => {
    expect(formatPayMonth("2026-11")).toBe("November 2026");
    expect(parseNonNegativeMoney("50000")).toBe(50000);
    expect(parseNonNegativeMoney("")).toBe(0);
    expect(parseNonNegativeMoney("-100")).toBeNull();
    expect(parseNonNegativeMoney("abc")).toBeNull();
  });
});
