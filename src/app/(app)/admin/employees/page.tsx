import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Search, UserPlus } from "lucide-react";
import { Avatar, Card, Chip, PageHeader } from "@/components/ui";
import { can, ROLE_LABEL } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ImportForm } from "./import-form";

type Row = { id: string; full_name: string; email: string; designation: string | null; department: string | null; role: keyof typeof ROLE_LABEL; active: boolean; photo_url: string | null; auth_user_id: string | null };

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");
  const { q = "", show } = await searchParams;
  const inactive = show === "inactive";

  const supabase = await createClient();
  let query = supabase.from("employees").select("id,full_name,email,designation,department,role,active,photo_url,auth_user_id").eq("active", !inactive).order("full_name");
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,department.ilike.%${term}%,designation.ilike.%${term}%`);
  const { data } = await query.returns<Row[]>();
  const people = data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Employees" subtitle="Add people, change managers and roles, upload the HR sheet" />
      <Link href="/admin/employees/new" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-navy px-6 text-sm font-bold text-white">
        <UserPlus className="size-5" strokeWidth={2} /> Add employee
      </Link>

      <form className="flex items-center gap-2 rounded-full bg-white px-4 ring-1 ring-lavender focus-within:ring-navy">
        <Search className="size-5 text-navy" strokeWidth={2} />
        <input name="q" defaultValue={q} placeholder="Search name, email or team" aria-label="Search employees" className="h-12 flex-1 bg-transparent text-sm outline-none" />
        {inactive && <input type="hidden" name="show" value="inactive" />}
      </form>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-white p-1 ring-1 ring-lavender">
        {[false, true].map((x) => (
          <Link
            key={String(x)}
            href={x ? "/admin/employees?show=inactive" : "/admin/employees"}
            aria-current={inactive === x ? "page" : undefined}
            className={`rounded-full py-2 text-center text-sm font-bold ${inactive === x ? "bg-navy text-white" : "text-navy"}`}
          >
            {x ? "Former" : "Active"}
          </Link>
        ))}
      </div>

      <Card>
        <p className="mb-1 text-xs text-graphite/60">{people.length} {inactive ? "former" : "active"} {people.length === 1 ? "person" : "people"}</p>
        <ul className="divide-y divide-lavender">
          {people.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/employees/${p.id}`} className="flex items-center gap-3 py-3">
                <Avatar name={p.full_name} src={p.photo_url} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-graphite">{p.full_name}</span>
                  <span className="block truncate text-xs text-graphite/70">
                    {[p.designation, p.department].filter(Boolean).join(" · ") || p.email}
                  </span>
                </span>
                {!p.auth_user_id && !inactive && <Chip tone="warning">Not signed in</Chip>}
                {p.role !== "employee" && <Chip>{ROLE_LABEL[p.role]}</Chip>}
                <ChevronRight className="size-4 text-navy" strokeWidth={2} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">Upload the HR sheet</h2>
        <ImportForm />
      </Card>
    </div>
  );
}
