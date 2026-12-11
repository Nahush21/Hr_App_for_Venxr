import { describe, expect, it } from "vitest";
import { parseEmployeesCsv, readCsv } from "./employees-csv";

const HEADER = "email,full_name,designation,department,manager_email,role,joining_date,phone";

describe("readCsv", () => {
  it("handles quotes, escaped quotes, commas and CRLF", () => {
    expect(readCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });

  it("drops blank lines", () => {
    expect(readCsv("a,b\n\n,\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("parseEmployeesCsv", () => {
  it("parses a valid sheet and infers manager role", () => {
    const csv = [
      HEADER,
      "ceo@venxr.com,Asha Rao,CEO,Leadership,,super_admin,2021-04-01,",
      "lead@venxr.com,Ravi K,Team Lead,Media,ceo@venxr.com,,2022-01-10,",
      "dev@venxr.com,Mina S,Analyst,Media,LEAD@venxr.com,,,",
    ].join("\n");
    const { rows, errors } = parseEmployeesCsv(csv);
    expect(errors).toEqual([]);
    expect(rows.map((r) => [r.email, r.role, r.manager_email])).toEqual([
      ["ceo@venxr.com", "super_admin", null],
      ["lead@venxr.com", "manager", "ceo@venxr.com"],
      ["dev@venxr.com", "employee", "lead@venxr.com"],
    ]);
  });

  it("keeps an explicit role even when the person has reports", () => {
    const csv = [HEADER, "hr@venxr.com,HR,,,,admin,,", "a@venxr.com,A,,,hr@venxr.com,,,"].join("\n");
    expect(parseEmployeesCsv(csv).rows[0].role).toBe("admin");
  });

  it("reports missing required columns", () => {
    expect(parseEmployeesCsv("surname,email\nx,y@venxr.com").errors).toEqual([
      'Missing required column "full_name" (e.g. "full name")',
    ]);
  });

  it("reads HR's own sheet: a title row, other heading names, extra columns", () => {
    const csv = [
      "Employee Directory,,,,,,",
      "Employee Details,Email ID,Designation,Employment Status,Employment Type,manager ,Depatment",
      "Asha Rao,ASHA@venxr.tech,Founder,Confirmed,Active,,Leadership",
      "Ravi K,ravi@venxr.tech,Team Lead,Confirmed,Active,asha rao,Engineering",
      "Mina S,mina@venxr.tech,Developer,Probation,Active,ravi@venxr.tech,",
    ].join("\n");
    const { rows, errors } = parseEmployeesCsv(csv);
    expect(errors).toEqual([]);
    expect(rows.map((r) => [r.email, r.full_name, r.department, r.manager_email, r.role])).toEqual([
      ["asha@venxr.tech", "Asha Rao", "Leadership", null, "manager"],
      ["ravi@venxr.tech", "Ravi K", "Engineering", "asha@venxr.tech", "manager"],
      ["mina@venxr.tech", "Mina S", null, "ravi@venxr.tech", "employee"],
    ]);
  });

  it("names the line and the problem when a manager given by name can't be found", () => {
    const csv = ["Name,Email ID,Reporting Manager", "A,a@venxr.tech,Nobody Here", "B,b@venxr.tech,", "B,b2@venxr.tech,"].join("\n");
    expect(parseEmployeesCsv(csv).errors).toEqual([`a@venxr.tech: manager "nobody here" isn't in the sheet. Use their email instead`]);
    const twins = ["Name,Email,Manager", "B,b@venxr.tech,", "B,b2@venxr.tech,", "C,c@venxr.tech,b"].join("\n");
    expect(parseEmployeesCsv(twins).errors).toEqual([`c@venxr.tech: manager "b" matches two people. Use their email instead`]);
  });

  it("says plainly when an Excel file is uploaded instead of a CSV", () => {
    expect(parseEmployeesCsv("PK\u0003\u0004binary").errors[0]).toMatch(/Excel file/);
  });

  it("flags bad emails, duplicates, unknown managers, bad roles and dates", () => {
    const csv = [
      HEADER,
      "not-an-email,X,,,,,,",
      "a@venxr.com,A,,,ghost@venxr.com,boss,2024-02-30,",
      "a@venxr.com,A again,,,,,,",
    ].join("\n");
    const { errors } = parseEmployeesCsv(csv);
    expect(errors).toContain("Line 2: invalid or missing email");
    expect(errors).toContain("Line 4: duplicate email a@venxr.com");
    expect(errors).toContain("a@venxr.com: manager ghost@venxr.com is not in the sheet or the app");
    expect(errors.some((e) => e.startsWith("Line 3: role must be"))).toBe(true);
    expect(errors).toContain("Line 3: joining_date must be YYYY-MM-DD");
  });

  it("accepts managers that already exist in the app", () => {
    const csv = [HEADER, "a@venxr.com,A,,,boss@venxr.com,,,"].join("\n");
    expect(parseEmployeesCsv(csv, ["Boss@venxr.com"]).errors).toEqual([]);
  });

  it("allows only one super-admin", () => {
    const csv = [HEADER, "a@venxr.com,A,,,,super_admin,,", "b@venxr.com,B,,,,super_admin,,"].join("\n");
    expect(parseEmployeesCsv(csv).errors).toContain("Only one super-admin is allowed; the sheet has 2: a@venxr.com, b@venxr.com");
  });

  it("detects reporting cycles and self-management", () => {
    const csv = [
      HEADER,
      "a@venxr.com,A,,,b@venxr.com,,,",
      "b@venxr.com,B,,,a@venxr.com,,,",
      "c@venxr.com,C,,,c@venxr.com,,,",
    ].join("\n");
    const { errors } = parseEmployeesCsv(csv);
    expect(errors.some((e) => e.includes("loops back"))).toBe(true);
    expect(errors).toContain("Line 4: c@venxr.com cannot be their own manager");
  });
});
