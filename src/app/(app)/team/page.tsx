import { redirect } from "next/navigation";
import { ClipboardCheck } from "lucide-react";
import { PeopleList } from "@/components/profile/profile-view";
import { Card, ComingSoon, PageHeader } from "@/components/ui";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function TeamPage() {
  const me = await requireEmployee();
  if (!can(me.role, "viewTeam")) redirect("/");

  const supabase = await createClient();
  const { data: reports } = await supabase
    .from("employees")
    .select("id,full_name,photo_url,designation")
    .eq("manager_id", me.id)
    .eq("active", true)
    .order("full_name");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="My team" subtitle="Your direct reports" />
      <Card>
        {reports && reports.length > 0 ? (
          <PeopleList people={reports} />
        ) : (
          <p className="py-6 text-center text-sm text-graphite/70">No one reports to you directly yet.</p>
        )}
      </Card>
      <ComingSoon icon={ClipboardCheck} title="Approvals and team attendance" slice="S7">
        Approve leave and WFH for direct and indirect reports, see who is in today, and export attendance to CSV.
      </ComingSoon>
    </div>
  );
}
