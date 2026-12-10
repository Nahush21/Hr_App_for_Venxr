import Link from "next/link";
import { ChevronRight, ClipboardCheck, Settings, Users } from "lucide-react";
import { CheckInCard } from "@/components/check-in-card";
import { Card } from "@/components/ui";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { greeting, todayLabel } from "@/lib/format";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";


export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const [attendance, pending] = await Promise.all([
    isVisible(flags, "attendance", me.role) ? getMyAttendance(me.id, 0) : Promise.resolve({ today: [] }),
    requestsOn || isVisible(flags, "expenses", me.role) ? pendingApprovals() : Promise.resolve(0),
  ]);
  const wfhToday = isVisible(flags, "wfh", me.role) ? await hasWfhToday(me.id) : false;
  const firstName = me.full_name.split(" ")[0];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-graphite/70">{todayLabel()}</p>
        <h1 className="text-2xl font-bold">
          {greeting()}, {firstName}
        </h1>
      </div>

      {isVisible(flags, "attendance", me.role) && (
        <CheckInCard sessions={attendance.today} consentAt={me.location_consent_at} hiddenNote={!flags.attendance} wfhToday={wfhToday} />
      )}


      {pending > 0 && (
        <ShortcutCard href="/approvals" icon={ClipboardCheck} title={`Pending approvals (${pending})`} text="Leave, WFH and expense claims waiting for you" />
      )}
      {can(me.role, "viewTeam") && (
        <ShortcutCard href="/team" icon={Users} title="My team" text="Who's in today, attendance and leave calendar" />
      )}
      {can(me.role, "manageEmployees") && (
        <ShortcutCard href="/admin" icon={Settings} title="Admin" text="Employees, offices and leave setup" />
      )}
    </div>
  );
}

function ShortcutCard({ href, icon: Icon, title, text }: { href: string; icon: typeof Users; title: string; text: string }) {
  return (
    <Link href={href}>
      <Card className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-lavender">
          <Icon className="size-5 text-navy" strokeWidth={2} />
        </span>
        <span className="flex-1">
          <span className="block font-heading font-bold text-navy">{title}</span>
          <span className="block text-sm text-graphite/70">{text}</span>
        </span>
        <ChevronRight className="size-5 text-navy" strokeWidth={2} />
      </Card>
    </Link>
  );
}

async function pendingApprovals(): Promise<number> {
  const supabase = await createClient();
  const [{ data }, { data: claims }] = await Promise.all([supabase.rpc("pending_approval_count"), supabase.rpc("expense_inbox")]);
  return (typeof data === "number" ? data : 0) + (Array.isArray(claims) ? claims.length : 0);
}
