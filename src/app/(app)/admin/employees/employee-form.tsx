"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import type { Employee } from "@/lib/types";
import { saveEmployee, type FormState } from "./actions";

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";
const LABEL = "flex flex-col gap-1 text-sm font-medium text-navy";

type Option = { id: string; full_name: string; designation: string | null };

export function EmployeeForm({
  employee,
  managers,
  departments,
  roles,
}: {
  employee?: Employee;
  managers: Option[];
  departments: string[];
  roles: Role[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEmployee, { errors: [], message: null });
  const lockedRole = employee && !roles.includes(employee.role);

  return (
    <form action={action} className="flex flex-col gap-3">
      {employee && <input type="hidden" name="id" value={employee.id} />}
      <label className={LABEL}>
        Full name
        <input name="full_name" required maxLength={100} defaultValue={employee?.full_name} className={FIELD} />
      </label>
      <label className={LABEL}>
        Work email (used to sign in)
        <input name="email" type="email" required defaultValue={employee?.email} autoComplete="off" className={FIELD} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Designation
          <input name="designation" defaultValue={employee?.designation ?? ""} className={FIELD} />
        </label>
        <label className={LABEL}>
          Department
          <input name="department" list="departments" defaultValue={employee?.department ?? ""} className={FIELD} />
          <datalist id="departments">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>
      </div>
      <label className={LABEL}>
        Reports to
        <select name="manager_id" defaultValue={employee?.manager_id ?? ""} className={FIELD}>
          <option value="">No manager (top of the tree)</option>
          {managers
            .filter((m) => m.id !== employee?.id)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
                {m.designation ? ` · ${m.designation}` : ""}
              </option>
            ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Role
          {lockedRole ? (
            <>
              <input type="hidden" name="role" value={employee!.role} />
              <span className="flex h-12 items-center px-1 text-sm font-normal text-graphite/70">{ROLE_LABEL[employee!.role]} (HR admin or super-admin only)</span>
            </>
          ) : (
            <select name="role" defaultValue={employee?.role ?? "employee"} className={FIELD}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          )}
        </label>
        <label className={LABEL}>
          Joining date
          <input name="joining_date" type="date" defaultValue={employee?.joining_date ?? ""} className={FIELD.replace("px-4", "px-2")} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Birthday (optional)
          <input name="date_of_birth" type="date" defaultValue={employee?.date_of_birth ?? ""} className={FIELD.replace("px-4", "px-2")} />
        </label>
        <label className={LABEL}>
          Phone (optional)
          <input name="phone" type="tel" inputMode="tel" defaultValue={employee?.phone ?? ""} className={FIELD} />
        </label>
      </div>

      {state.errors.length > 0 && (
        <ul role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : employee ? "Save changes" : "Add employee"}
      </Button>
    </form>
  );
}
