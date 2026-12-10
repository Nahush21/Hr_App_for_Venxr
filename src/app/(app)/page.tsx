import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, House, Network, Settings, Users } from "lucide-react";
import { Button, Card, Chip } from "@/components/ui";
import { getFeatureFlags, isVisible, type Feature } from "@/lib/features";
import { greeting, todayLabel } from "@/lib/format";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";

const QUICK_ACTIONS: { href: string; label: string; icon: typeof Users; feature?: Feature }[] = [
  { href: "/requests", label: "Apply leave", icon: CalendarDays, feature: "leave" },
  { href: "/requests", label: "Request WFH", icon: House, feature: "wfh" },
  { href: "/people", label: "Org chart", icon: Network, feature: "org" },
  { href: "/people", label: "People", icon: Users },
];

export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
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
        <Card className="bg-navy text-white ring-0">
          <div className="flex items-center justify-between">
            <span className="text-sm text-sky">Today</span>
            <Chip>Not checked in</Chip>
          </div>
          <p className="mt-3 font-heading text-4xl font-bold">0:00</p>
          <p className="text-sm text-white/80">hours worked</p>
          <Button disabled className="mt-4 w-full bg-white text-navy disabled:bg-white/30 disabled:text-white">
            <Clock className="size-5" strokeWidth={2} /> Check in — coming in S2
          </Button>
          {!flags.attendance && <p className="mt-2 text-center text-xs text-sky">Hidden from staff until switched on in Admin</p>}
        </Card>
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

      {can(me.role, "viewTeam") && (
        <ShortcutCard href="/team" icon={Users} title="My team" text="Reports, attendance and approvals" />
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
