import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { getFormOptions } from "@/lib/admin-employees";
import { assignableRoles } from "@/lib/employee-form";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "@/lib/types";
import { setActive, setFounder } from "../actions";
import { EmployeeForm } from "../employee-form";

export default async function EditEmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; deactivated?: string; reactivated?: string; founder?: string; unfounder?: string; error?: string }>;
}) {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");
  const [{ id }, flash] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: person }, options, { count: reports }] = await Promise.all([
    supabase.from("employees").select(EMPLOYEE_COLUMNS).eq("id", id).maybeSingle<Employee>(),
    getFormOptions(),
    supabase.from("employees").select("id", { count: "exact", head: true }).eq("manager_id", id).eq("active", true),
  ]);
  if (!person) notFound();
  const isSelf = person.id === me.id;
  const canManageRoles = can(me.role, "manageRoles");

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/employees" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Employees
      </Link>
      <PageHeader title={person.full_name} subtitle={person.active ? (person.auth_user_id ? "Has signed in" : "Hasn't signed in yet") : "Former employee"} />
      {flash.saved && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">Saved.</p>}
      {flash.deactivated && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">Deactivated: they can no longer sign in.</p>}
      {flash.reactivated && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">Reactivated.</p>}
      {flash.founder && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">Marked as the founder.</p>}
      {flash.unfounder && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">No longer marked as the founder.</p>}
      {flash.error && <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">{flash.error}</p>}

      <Card>
        <EmployeeForm employee={person} managers={options.managers} departments={options.departments} roles={assignableRoles(me.role)} />
      </Card>

      <Card className="flex flex-col gap-3">
        <Link href={`/people/${person.id}`} className="flex items-center gap-2 text-sm font-bold text-navy">
          <ExternalLink className="size-4" strokeWidth={2} /> Profile and temporary password
        </Link>
        {!isSelf && person.role !== "super_admin" && (
          <form action={setActive}>
            <input type="hidden" name="id" value={person.id} />
            <input type="hidden" name="active" value={String(!person.active)} />
            {person.active ? (
              <>
                <p className="mb-2 text-sm text-graphite/70">
                  Left Venxr? Deactivate them: they can&apos;t sign in, and their history stays.
                  {reports ? ` First move their ${reports} report${reports > 1 ? "s" : ""} to another manager.` : ""}
                </p>
                <Button variant="danger" className="w-full" disabled={Boolean(reports)}>
                  Deactivate
                </Button>
              </>
            ) : (
              <Button variant="secondary" className="w-full">
                Reactivate
              </Button>
            )}
          </form>
        )}
        {person.role === "super_admin" && <Chip>Super-admin account</Chip>}
      </Card>

      {canManageRoles && person.role !== "super_admin" && person.active && (
        <Card className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
            Founder {person.is_founder && <Chip tone="badge">Founder</Chip>}
          </h2>
          <p className="text-sm text-graphite/70">
            The founder approves and corrects HR&apos;s attendance regularisations, together with the super-admin. Only one person can be the founder; marking
            someone new removes the mark from the current one.
          </p>
          <form action={setFounder}>
            <input type="hidden" name="id" value={person.id} />
            <input type="hidden" name="founder" value={String(!person.is_founder)} />
            <Button variant="secondary" className="w-full">
              {person.is_founder ? "Remove founder mark" : "Mark as founder"}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
