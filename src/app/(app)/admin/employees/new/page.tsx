import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { getFormOptions } from "@/lib/admin-employees";
import { assignableRoles } from "@/lib/employee-form";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { EmployeeForm } from "../employee-form";

export default async function NewEmployeePage() {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");
  const { managers, departments } = await getFormOptions();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/employees" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Employees
      </Link>
      <PageHeader title="Add employee" subtitle="After saving, give them a temporary password from their page." />
      <Card>
        <EmployeeForm managers={managers} departments={departments} roles={assignableRoles(me.role)} />
      </Card>
    </div>
  );
}
