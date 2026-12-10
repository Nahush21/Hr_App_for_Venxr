import Link from "next/link";
import { Award, ChevronRight, Star } from "lucide-react";
import { BadgeMark } from "@/components/badge-chip";
import { NotBuilt } from "@/components/not-built";
import { PresenceLegend } from "@/components/presence";
import { Avatar, Card, Chip, EmptyState, PageHeader, SectionLabel } from "@/components/ui";
import { appraisalPeriod, summariseBadges } from "@/lib/appraisal";
import { awardLine, type FeedAward } from "@/lib/badges";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { formatDate, istDate } from "@/lib/format";
import { reportsBelow } from "@/lib/presence";
import { getPresence } from "@/lib/presence-server";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

type Person = { id: string; full_name: string; photo_url: string | null; designation: string | null; manager_id: string | null };

export default async function AppraisalPage({ searchParams }: { searchParams: Promise<{ year?: string; person?: string }> }) {
  const [me, flags, params] = await Promise.all([requireEmployee(), getFeatureFlags(), searchParams]);
  const today = istDate();
  const period = appraisalPeriod(params.year, today);
  const badgesOn = isVisible(flags, "badges", me.role);

  const roadmap = (
    <NotBuilt
      icon={Star}
      title="Review cycles, KPIs and ratings"
      module="M8 + M9"
      points={[
        "Employee and manager align on weighted KPIs and update progress over the cycle",
        "HR opens a cycle: self-review → manager review & rating → HR finalises",
        "Badges received in the period are attached to each review as evidence",
      ]}
      note="Badge evidence is live now; review cycles are Phase 2."
    />
  );

  if (!badgesOn) {
    return (
      <div className="flex flex-col gap-5 animate-fade-up">
        <PageHeader eyebrow="Growth" title="Appraisal" subtitle="Goals, KPIs, and performance review cycles." />
        {roadmap}
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: peopleData }, { data: countData }, presence] = await Promise.all([
    supabase.from("employees").select("id,full_name,photo_url,designation,manager_id").eq("active", true).neq("role", "super_admin").order("full_name"),
    supabase.rpc("badge_counts", { p_from: period.from, p_to: period.to }),
    getPresence(),
  ]);
  const people = (peopleData ?? []) as Person[];
  const counts = new Map(((countData ?? []) as { recipient_id: string; awards: number }[]).map((c) => [c.recipient_id, c.awards]));
  const countOf = (id: string) => counts.get(id) ?? 0;

  // Whose evidence I may open: HR, HR exec and the super-admin → everyone; a manager → everyone below them.
  const hr = me.role === "admin" || me.role === "hr_exec" || me.role === "super_admin";
  const reviewees = hr ? new Set(people.filter((p) => p.id !== me.id).map((p) => p.id)) : reportsBelow(me.id, people);
  const self = me.role === "super_admin" ? null : (people.find((p) => p.id === me.id) ?? null);
  const target = params.person && reviewees.has(params.person) ? (people.find((p) => p.id === params.person) ?? self) : self;

  const { data: awardData } = target
    ? await supabase.rpc("badges_for", { p_employee: target.id, p_from: period.from, p_to: period.to })
    : { data: [] };
  const awards = (awardData ?? []) as FeedAward[];
  const summary = summariseBadges(awards);
  const team = people.filter((p) => reviewees.has(p.id)).sort((a, b) => countOf(b.id) - countOf(a.id) || a.full_name.localeCompare(b.full_name));
  const thisYear = Number(today.slice(0, 4));
  const yearHref = (y: number) => `/appraisal?year=${y}${target && target.id !== me.id ? `&person=${target.id}` : ""}`;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Growth"
        title="Appraisal"
        subtitle="Badges received in the review period count as appraisal evidence."
        action={
          <nav aria-label="Review period" className="flex gap-1.5">
            {[thisYear - 1, thisYear].map((y) => (
              <Link
                key={y}
                href={yearHref(y)}
                aria-current={y === period.year ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${y === period.year ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-lavender hover:ring-periwinkle"}`}
              >
                {y}
              </Link>
            ))}
          </nav>
        }
      />

      {target && (
        <section className="flex flex-col gap-2">
          <SectionLabel
            right={
              self && target.id !== me.id ? (
                <Link href={`/appraisal?year=${period.year}`} className="text-xs font-bold text-navy/70 hover:text-navy">
                  My evidence
                </Link>
              ) : undefined
            }
          >
            {target.id === me.id ? "My evidence" : `Evidence · ${target.full_name}`} · {period.year}
          </SectionLabel>
          <Card>
            <div className="flex items-center gap-3">
              <Avatar name={target.full_name} src={target.photo_url} size={44} presence={presence[target.id]} />
              <div className="min-w-0 flex-1">
                <Link href={`/people/${target.id}`} className="block truncate font-heading text-sm font-bold text-navy hover:underline">
                  {target.full_name}
                </Link>
                <p className="truncate text-xs text-graphite/65">{target.designation ?? "Team member"}</p>
              </div>
              <span className="text-right">
                <span className="block font-heading text-2xl font-bold tabular-nums text-navy">{awards.length}</span>
                <span className="block text-[11px] font-semibold text-graphite/60">{awards.length === 1 ? "badge" : "badges"}</span>
              </span>
            </div>

            {summary.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {summary.map((b) => (
                  <li key={b.name} className="flex items-center gap-1.5 rounded-full bg-arctic py-1 pl-1 pr-2.5 ring-1 ring-lavender">
                    <BadgeMark icon={b.icon} size={22} />
                    <span className="text-xs font-semibold text-navy">
                      {b.name} ×{b.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {awards.length > 0 ? (
              <ul className="mt-4 flex flex-col gap-3 border-t border-lavender/70 pt-4">
                {awards.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <BadgeMark icon={a.icon} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-navy">{a.badge_name}</p>
                      <p className="mt-0.5 text-sm text-graphite/80">“{a.citation}”</p>
                      <p className="mt-1 text-xs text-graphite/55">
                        {awardLine(a)} · {formatDate(a.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Award} title={`No badges in ${period.year}`} subtitle="Badges given during the year appear here as evidence for the review." />
            )}
          </Card>
        </section>
      )}

      {team.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionLabel>
            {hr ? "Everyone" : "My team"} · badges in {period.year}
          </SectionLabel>
          <Card className="p-2 sm:p-3">
            <ul className="divide-y divide-lavender/70">
              {team.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/appraisal?year=${period.year}&person=${p.id}`}
                    aria-current={target?.id === p.id ? "page" : undefined}
                    className={`group flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-arctic ${target?.id === p.id ? "bg-arctic" : ""}`}
                  >
                    <Avatar name={p.full_name} src={p.photo_url} size={36} presence={presence[p.id]} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-navy">{p.full_name}</span>
                      <span className="block truncate text-xs text-graphite/60">{p.designation ?? "Team member"}</span>
                    </span>
                    <Chip tone={countOf(p.id) > 0 ? "badge" : "neutral"}>
                      {countOf(p.id)} {countOf(p.id) === 1 ? "badge" : "badges"}
                    </Chip>
                    <ChevronRight className="size-4 shrink-0 text-navy/45 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                  </Link>
                </li>
              ))}
            </ul>
            <PresenceLegend className="mt-2 border-t border-lavender/70 px-2.5 pt-3" />
          </Card>
        </section>
      )}

      {roadmap}
    </div>
  );
}
