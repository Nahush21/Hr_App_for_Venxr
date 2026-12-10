import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { TeamToday } from "@/components/dashboard/team-today";
import { PageHeader } from "@/components/ui";
import { todayLabel } from "@/lib/format";
import { teamTodayScope } from "@/lib/presence";
import { getPresence, getPresencePeople } from "@/lib/presence-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";

/** Company today (opened from Home): everyone's status today, with a My team view for managers and employees. */
export default async function CompanyTodayPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [me, { view }, people, presence] = await Promise.all([requireEmployee(), searchParams, getPresencePeople(), getPresence()]);
  const hr = me.role === "admin" || me.role === "hr_exec" || me.role === "super_admin";
  const scope = hr ? null : teamTodayScope(me, people);
  const showTeam = scope !== null && scope.size > 0 && view === "team";
  const shown = showTeam ? people.filter((p) => scope.has(p.id)) : people.filter((p) => p.id !== me.id);

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      <Link href="/" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Home
      </Link>
      <PageHeader eyebrow={todayLabel()} title="Company today" subtitle="Who's in the office, working from home or on leave today." />

      {scope && scope.size > 0 && (
        <nav aria-label="Who to show" className="flex gap-1.5">
          {[
            { key: "all", label: "Everyone", href: "/today", active: !showTeam },
            { key: "team", label: "My team", href: "/today?view=team", active: showTeam },
          ].map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${t.active ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-lavender hover:ring-periwinkle"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}

      <TeamToday
        title={showTeam ? "My team" : "Everyone"}
        people={shown}
        presence={presence}
        moreHref={can(me.role, "viewTeam") ? "/attendance?team=today#team" : undefined}
        moreLabel="Team attendance"
      />
    </div>
  );
}
