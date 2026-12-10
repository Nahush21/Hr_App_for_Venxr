import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, CalendarCog, ChevronRight, MapPin, Users } from "lucide-react";
import { Card, Chip, Field, PageHeader } from "@/components/ui";
import { FEATURE_DEFAULTS, getFeatureFlags, type Feature } from "@/lib/features";
import { can, ROLE_LABEL, type Role } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { setFeatureFlag } from "./actions";

const FEATURE_LABEL: Record<Feature, string> = {
  attendance: "Attendance (check-in / out)",
  leave: "Leave",
  wfh: "Work from home",
  regularisation: "Regularisation",
  team: "Team views and CSV",
  org: "Org chart",
  policies: "Policy centre",
  expenses: "Expense claims",
  badges: "Badges and recognition",
};

export default async function AdminPage() {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");
  const isSuperAdmin = can(me.role, "configureCompany");

  const supabase = await createClient();
  const [{ data: employees }, { data: offices }, flags] = await Promise.all([
    supabase.from("employees").select("role,active,auth_user_id"),
    supabase.from("offices").select("id,name,radius_m").order("name"),
    getFeatureFlags(),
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
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-bold">Offices</h2>
          {isSuperAdmin && (
            <Link href="/admin/offices" className="flex items-center gap-1 text-sm font-medium text-navy">
              Manage <ChevronRight className="size-4" strokeWidth={2} />
            </Link>
          )}
        </div>
        {offices && offices.length > 0 ? (
          <ul className="divide-y divide-lavender">
            {offices.map((o) => (
              <li key={o.id} className="flex items-center gap-2 py-3 text-sm">
                <MapPin className="size-4 text-navy" strokeWidth={2} />
                <span className="flex-1">{o.name}</span>
                <span className="text-graphite/70">{o.radius_m} m</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-graphite/70">
            No office set yet. {isSuperAdmin ? "Add one under Manage." : "A super-admin needs to add one."}
          </p>
        )}
      </Card>

      {/* HR sets leave up before the `leave` flag is switched on, so this isn't flag-gated. */}
      {can(me.role, "manageLeave") && (
        <Link href="/admin/leave">
          <Card className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-lavender">
              <CalendarCog className="size-5 text-navy" strokeWidth={2} />
            </span>
            <span className="flex-1">
              <span className="block font-heading font-bold text-navy">Leave setup</span>
              <span className="block text-sm text-graphite/70">Leave types, yearly balances, WFH limit</span>
            </span>
            <ChevronRight className="size-5 text-navy" strokeWidth={2} />
          </Card>
        </Link>
      )}

      {isSuperAdmin && (
        <Card>
          <h2 className="font-bold">Features</h2>
          <p className="mb-2 text-sm text-graphite/70">
            Switch a feature on only after it passes its checks. You always see every feature; staff see only those that are on.
          </p>
          <ul className="divide-y divide-lavender">
            {(Object.keys(FEATURE_DEFAULTS) as Feature[]).map((key) => (
              <li key={key} className="flex items-center justify-between gap-3 py-3">
                <span className="text-sm">{FEATURE_LABEL[key]}</span>
                <form action={setFeatureFlag} className="flex items-center gap-2">
                  <input type="hidden" name="key" value={key} />
                  <input type="hidden" name="enabled" value={String(!flags[key])} />
                  <Chip tone={flags[key] ? "success" : "neutral"}>{flags[key] ? "On" : "Off"}</Chip>
                  <button className="rounded-full border border-navy/30 px-3 py-1 text-xs font-bold text-navy">
                    {flags[key] ? "Turn off" : "Turn on"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Link href="/admin/badges">
        <Card className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-lavender">
            <Award className="size-5 text-navy" strokeWidth={2} />
          </span>
          <span className="flex-1">
            <span className="block font-heading font-bold text-navy">Badges</span>
            <span className="block text-sm text-graphite/70">Define what managers can recognise people for</span>
          </span>
          <ChevronRight className="size-5 text-navy" strokeWidth={2} />
        </Card>
      </Link>

      <Link href="/admin/employees">
        <Card className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-lavender">
            <Users className="size-5 text-navy" strokeWidth={2} />
          </span>
          <span className="flex-1">
            <span className="block font-heading font-bold text-navy">Manage employees</span>
            <span className="block text-sm text-graphite/70">Add people, change managers, upload the HR sheet</span>
          </span>
          <ChevronRight className="size-5 text-navy" strokeWidth={2} />
        </Card>
      </Link>
    </div>
  );
}
