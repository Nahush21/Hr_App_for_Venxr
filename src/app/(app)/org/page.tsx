import { OrgTree, type OrgPerson } from "@/components/org-tree";
import { PageHeader } from "@/components/ui";
import { getPresence } from "@/lib/presence-server";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function OrgChartPage() {
  const me = await requireEmployee();
  const supabase = await createClient();
  const [presence, { data }] = await Promise.all([
    getPresence(),
    supabase
      .from("employees")
      .select("id,full_name,designation,department,email,phone,photo_url,manager_id")
      .eq("active", true)
      .neq("role", "super_admin")
      .order("full_name")
      .returns<OrgPerson[]>(),
  ]);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Structure"
        title="Org chart"
        subtitle="Reporting hierarchy across Venxr. Tap any card for profile details or use − / + to collapse branches."
      />
      <OrgTree people={(data ?? []).map((p) => ({ ...p, presence: presence[p.id] }))} meId={me.id} />
    </div>
  );
}
