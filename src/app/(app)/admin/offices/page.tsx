import { redirect } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { OfficeCard } from "./office-card";
import { OfficeForm } from "./office-form";

export default async function OfficesPage() {
  const me = await requireEmployee();
  if (!can(me.role, "configureCompany")) redirect("/");

  const supabase = await createClient();
  const { data: offices } = await supabase
    .from("offices")
    .select("id,name,latitude,longitude,radius_m")
    .order("name");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Offices"
        subtitle="Employees can check in only inside one of these circles (unless they have approved WFH)."
      />
      {(offices ?? []).map((o) => (
        <OfficeCard key={o.id} office={o} />
      ))}
      <Card>
        <h2 className="mb-3 font-bold">{offices?.length ? "Add another office" : "Add the first office"}</h2>
        <OfficeForm />
      </Card>
    </div>
  );
}
