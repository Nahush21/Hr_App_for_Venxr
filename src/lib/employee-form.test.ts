import { describe, expect, it } from "vitest";
import { assignableRoles, friendlyDbError, parseEmployeeForm } from "./employee-form";

const ok = { full_name: " Ana Rao ", email: "Ana@Venxr.com", designation: "", department: "HR", manager_id: "", role: "employee", joining_date: "2026-12-01", phone: "+91 98765 43210" };

describe("parseEmployeeForm", () => {
  it("trims, lower-cases the email and blanks empty fields", () => {
    expect(parseEmployeeForm(ok, "admin").value).toEqual({
      full_name: "Ana Rao", email: "ana@venxr.com", designation: null, department: "HR", manager_id: null, role: "employee", joining_date: "2026-12-01", date_of_birth: null, phone: "+91 98765 43210",
    });
  });

  it("refuses bad input with one message each", () => {
    const { errors } = parseEmployeeForm({ full_name: "", email: "nope", manager_id: "x", role: "employee", joining_date: "12/01/2026", phone: "call me" }, "admin");
    expect(errors).toHaveLength(5);
  });

  it("HR admin and the super-admin may give HR rights; HR exec may not; nobody gives super-admin", () => {
    expect(parseEmployeeForm({ ...ok, role: "admin" }, "admin").errors).toEqual([]);
    expect(parseEmployeeForm({ ...ok, role: "hr_exec" }, "admin").errors).toEqual([]);
    expect(parseEmployeeForm({ ...ok, role: "admin" }, "hr_exec").errors).toEqual(["You can't give that role."]);
    expect(parseEmployeeForm({ ...ok, role: "super_admin" }, "admin").errors).toEqual(["You can't give that role."]);
    expect(parseEmployeeForm({ ...ok, role: "admin" }, "super_admin").errors).toEqual([]);
    expect(parseEmployeeForm({ ...ok, role: "super_admin" }, "super_admin").errors).toEqual(["You can't give that role."]);
    expect(assignableRoles("admin")).toEqual(["employee", "manager", "hr_exec", "admin"]);
    expect(assignableRoles("hr_exec")).toEqual(["employee", "manager"]);
    expect(assignableRoles("super_admin")).toEqual(["employee", "manager", "hr_exec", "admin"]);
  });
});

describe("friendlyDbError", () => {
  it("explains duplicate emails", () => {
    expect(friendlyDbError('duplicate key value violates unique constraint "employees_email_key"', "23505")).toBe("Someone with this email is already in the app.");
  });
});
