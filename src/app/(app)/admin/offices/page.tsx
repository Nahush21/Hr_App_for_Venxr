import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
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
    <div className="flex flex-col gap-5 animate-fade-up">
      <Link
        href="/admin"
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> Admin
      </Link>
      <PageHeader
        eyebrow="Geofencing"
        title="Offices"
        subtitle="Employees can check in only inside one of these circles (unless they have approved WFH)."
      />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-6">
          {(offices ?? []).map((o) => (
            <OfficeCard key={o.id} office={o} />
          ))}
        </div>
        <Card className="lg:col-span-6">
          <h2 className="mb-3 text-base font-bold">{offices?.length ? "Add another office" : "Add the first office"}</h2>
          <OfficeForm />
        </Card>
      </div>
    </div>
  );
}
