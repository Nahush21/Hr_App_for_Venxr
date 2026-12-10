import { redirect } from "next/navigation";
import { Building2, Upload } from "lucide-react";
import { Card, ComingSoon, Field, PageHeader } from "@/components/ui";
import { can, ROLE_LABEL, type Role } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");

  const supabase = await createClient();
  const [{ data: employees }, { data: offices }] = await Promise.all([
    supabase.from("employees").select("role,active,auth_user_id"),
    supabase.from("offices").select("id,name,latitude,longitude,radius_m").order("name"),
  ]);
  const active = (employees ?? []).filter((e) => e.active);
  const countFor = (role: Role) => active.filter((e) => e.role === role).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Admin" subtitle="Company setup" />
      <Card>
        <h2 className="mb-1 font-bold">Employees</h2>
        <dl>
          <Field label="Active" value={active.length} />
          <Field label="Signed in at least once" value={active.filter((e) => e.auth_user_id).length} />
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <Field key={r} label={ROLE_LABEL[r]} value={countFor(r)} />
          ))}
        </dl>
      </Card>
      <Card>
        <h2 className="mb-1 font-bold">Offices</h2>
        {offices && offices.length > 0 ? (
          <dl>
            {offices.map((o) => (
              <Field key={o.id} label={o.name} value={`${o.latitude.toFixed(5)}, ${o.longitude.toFixed(5)} · ${o.radius_m} m`} />
            ))}
          </dl>
        ) : (
          <p className="text-sm text-graphite/70">No office geofence set yet. A super-admin adds it in step 2.</p>
        )}
      </Card>
      <ComingSoon icon={Upload} title="Manage employees in the app" step={2}>
        Add, edit and deactivate employees, and upload the HR sheet as CSV. Until then, use the import script.
      </ComingSoon>
      {can(me.role, "configureCompany") && (
        <ComingSoon icon={Building2} title="Office geofence" step={2}>
          Set office location and radius using your phone&apos;s current position.
        </ComingSoon>
      )}
    </div>
  );
}
