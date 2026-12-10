import { describe, expect, it } from "vitest";
import { countByStatus, csvField, isIsoDate, shiftMonth, teamCsv, type TeamRow } from "./team";

const row: TeamRow = {
  employee_id: "1",
  full_name: "Sneha Patil",
  email: "sneha@venxr.com",
  photo_url: null,
  designation: "Engineer",
  department: "Product Engineering",
  manager_name: "Rohan Deshpande",
  first_in: "2026-12-10T04:00:00Z", // 09:30 IST
  last_out: "2026-12-10T12:45:00Z", // 18:15 IST
  minutes: 525,
  checked_in: false,
  status: "in_office",
  leave_portion: 0,
  wfh_approved: false,
};

describe("csvField", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvField("Deshpande, Rohan")).toBe('"Deshpande, Rohan"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField(null)).toBe("");
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField("-5")).toBe("'-5");
  });
});

describe("teamCsv", () => {
  it("writes a header and IST times", () => {
    const csv = teamCsv([row, { ...row, full_name: "A, B", status: "on_leave", minutes: 0, first_in: null, last_out: null }], "2026-12-10");
    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe("Name,Email,Department,Manager,Date,First in,Last out,Hours (h:mm),Minutes,Status,Note");
    expect(lines[1]).toBe("Sneha Patil,sneha@venxr.com,Product Engineering,Rohan Deshpande,2026-12-10,09:30,18:15,8:45,525,In office,");
    expect(lines[2].startsWith('"A, B",')).toBe(true);
    expect(lines[2]).toContain(",On leave,");
  });

  it("marks someone still checked in", () => {
    expect(teamCsv([{ ...row, checked_in: true }], "2026-12-10")).toContain(",09:30,still in,");
  });
});

describe("countByStatus", () => {
  it("counts every status, including zeros", () => {
    expect(countByStatus([{ status: "wfh" }, { status: "wfh" }, { status: "on_leave" }])).toEqual({
      in_office: 0,
      wfh: 2,
      on_leave: 1,
      missed_punch: 0,
      not_checked_in: 0,
    });
  });
});

describe("dates", () => {
  it("validates ISO dates", () => {
    expect(isIsoDate("2026-12-10")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("10/12/2026")).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });

  it("shifts months across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
