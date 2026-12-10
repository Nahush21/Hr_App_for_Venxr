import Link from "next/link";
import { CalendarDays, ChevronRight, ClipboardCheck, FileText, Laptop, Network, Settings, Users } from "lucide-react";
import { CheckInCard } from "@/components/check-in-card";
import { Card } from "@/components/ui";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { getFeatureFlags, isVisible, type Feature } from "@/lib/features";
import { greeting, todayLabel } from "@/lib/format";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

const QUICK_ACTIONS: { href: string; label: string; icon: typeof Users; feature?: Feature }[] = [
  { href: "/leave", label: "Apply leave", icon: CalendarDays, feature: "leave" },
  { href: "/wfh", label: "Request WFH", icon: Laptop, feature: "wfh" },
  { href: "/org", label: "Org chart", icon: Network },
  { href: "/documents", label: "Documents", icon: FileText },
];

export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const [attendance, pending] = await Promise.all([
    isVisible(flags, "attendance", me.role) ? getMyAttendance(me.id, 0) : Promise.resolve({ today: [] }),
    requestsOn ? pendingApprovals() : Promise.resolve(0),
  ]);
  const wfhToday = isVisible(flags, "wfh", me.role) ? await hasWfhToday(me.id) : false;
  const firstName = me.full_name.split(" ")[0];
  const actions = QUICK_ACTIONS.filter((a) => !a.feature || isVisible(flags, a.feature, me.role));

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

      <div className="grid grid-cols-4 gap-2">
        {actions.map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className="flex flex-col items-center gap-2 rounded-2xl p-2 text-center text-xs text-graphite">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender">
              <Icon className="size-5 text-navy" strokeWidth={2} />
            </span>
            {label}
          </Link>
        ))}
      </div>

      {pending > 0 && (
        <ShortcutCard href="/approvals" icon={ClipboardCheck} title={`Pending approvals (${pending})`} text="Leave and WFH waiting for your decision" />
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
  const { data } = await supabase.rpc("pending_approval_count");
  return typeof data === "number" ? data : 0;
}
