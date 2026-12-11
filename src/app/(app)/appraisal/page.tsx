import Link from "next/link";
import { Award, CalendarRange, CheckCircle2, ChevronRight, Circle, Star } from "lucide-react";
import { BadgeMark } from "@/components/badge-chip";
import { NotBuilt } from "@/components/not-built";
import { PresenceLegend } from "@/components/presence";
import { Avatar, Card, Chip, EmptyState, PageHeader, SectionLabel } from "@/components/ui";
import {
  CYCLE_STATE,
  cycleLabel,
  cycleState,
  halfPeriod,
  inCycle,
  participantsLabel,
  ratingLabel,
  schedulableHalves,
  summariseBadges,
  type AppraisalCycle,
} from "@/lib/appraisal";
import { awardLine, type FeedAward } from "@/lib/badges";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { formatDate, istDate } from "@/lib/format";
import { getPresence } from "@/lib/presence-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CycleAdminActions, ReviewForm, ScheduleCycleForm } from "./appraisal-forms";

export const dynamic = "force-dynamic";

type Review = {
  employee_id: string;
  self_rating: number | null;
  self_comment: string | null;
  self_submitted_at: string | null;
  manager_rating: number | null;
  manager_comment: string | null;
  manager_submitted_at: string | null;
  reviewer_name: string | null;
};
type TeamRow = { employee_id: string; full_name: string; photo_url: string | null; designation: string | null; is_direct: boolean; self_submitted: boolean; manager_submitted: boolean };
type ProgressRow = { employee_id: string; full_name: string; manager_name: string | null; self_submitted: boolean; manager_submitted: boolean };

const day = (d: string) => formatDate(`${d}T00:00:00+05:30`, { day: "numeric", month: "short", year: "numeric" });

// M8 appraisal cycles (decision-log #27): half-yearly on India's financial year. HR schedules
// the review window; each person sees only their own appraisal, managers see their reports'.
// HR sees who has submitted, not what they wrote.
export default async function AppraisalPage({ searchParams }: { searchParams: Promise<{ cycle?: string; person?: string }> }) {
  const [me, flags, params] = await Promise.all([requireEmployee(), getFeatureFlags(), searchParams]);
  const today = istDate();
  const supabase = await createClient();
  const hr = can(me.role, "runAppraisalCycle");
  const badgesOn = isVisible(flags, "badges", me.role);

  const { data: cycleData } = await supabase
    .from("appraisal_cycles")
    .select("id,fy_start,half,review_from,review_to,note,status,departments,rating_labels")
    .order("fy_start", { ascending: false })
    .order("half", { ascending: false });
  const cycles = (cycleData ?? []) as AppraisalCycle[];
  const cycle = cycles.find((c) => c.id === params.cycle) ?? cycles[0] ?? null;
  const halves = schedulableHalves(today).map((h) => ({ ...h, taken: cycles.some((c) => c.fy_start === h.fy && c.half === h.half) }));
  // HR picks participants from the departments people work in.
  const { data: deptData } = hr
    ? await supabase.from("employees").select("department").eq("active", true).neq("role", "super_admin").not("department", "is", null)
    : { data: [] };
  const departments = [...new Set(((deptData ?? []) as { department: string }[]).map((d) => d.department.trim()).filter(Boolean))].sort();

  const roadmap = (
    <NotBuilt
      icon={Star}
      title="Goals and KPIs"
      module="M9"
      points={["Employee and manager agree weighted KPIs each half", "Progress updates during the half feed the appraisal"]}
      note="Appraisal cycles and reviews are live; goals are Phase 2."
    />
  );

  if (!cycle) {
    return (
      <div className="flex flex-col gap-5 animate-fade-up">
        <PageHeader eyebrow="Growth" title="Appraisal" subtitle="Half-yearly reviews on the financial year: H1 Apr–Sep, H2 Oct–Mar." />
        {hr && (
          <section className="flex flex-col gap-2">
            <SectionLabel>Schedule a cycle</SectionLabel>
            <Card>
              <ScheduleCycleForm halves={halves} departments={departments} />
            </Card>
          </section>
        )}
        <Card>
          <EmptyState icon={CalendarRange} title="No appraisal cycle yet" subtitle="HR schedules a review week or month each half. You'll be notified and the dates will appear on your calendar." />
        </Card>
        {roadmap}
      </div>
    );
  }

  const state = cycleState(cycle, today);
  const participant = inCycle(cycle, me);
  const period = halfPeriod(cycle.fy_start, cycle.half);
  const label = cycleLabel(cycle.fy_start, cycle.half);
  const [{ data: teamData }, { data: progressData }, { data: mineData }, presence] = await Promise.all([
    supabase.rpc("appraisal_team", { p_cycle: cycle.id }),
    hr ? supabase.rpc("appraisal_progress", { p_cycle: cycle.id }) : Promise.resolve({ data: null }),
    participant ? supabase.rpc("appraisal_for", { p_cycle: cycle.id, p_employee: me.id }) : Promise.resolve({ data: null }),
    getPresence(),
  ]);
  const team = (teamData ?? []) as TeamRow[];
  const progress = progressData as ProgressRow[] | null;
  const mine = ((mineData ?? []) as Review[])[0] ?? null;
  const member = params.person ? team.find((t) => t.employee_id === params.person) ?? null : null;
  const { data: memberData } = member ? await supabase.rpc("appraisal_for", { p_cycle: cycle.id, p_employee: member.employee_id }) : { data: null };
  const memberReview = ((memberData ?? []) as Review[])[0] ?? null;

  // Badge evidence for whoever is on screen, from the half under review (decision-log #22).
  const evidenceFor = member ? { id: member.employee_id, name: member.full_name } : participant ? { id: me.id, name: me.full_name } : null;
  const { data: awardData } = badgesOn && evidenceFor ? await supabase.rpc("badges_for", { p_employee: evidenceFor.id, p_from: period.from, p_to: period.to }) : { data: [] };
  const awards = (awardData ?? []) as FeedAward[];
  const summary = summariseBadges(awards);
  const href = (c: string, person?: string) => `/appraisal?cycle=${c}${person ? `&person=${person}` : ""}`;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Growth"
        title="Appraisal"
        subtitle="Half-yearly reviews on the financial year. You see your own; managers also see their team's."
        action={
          cycles.length > 1 ? (
            <nav aria-label="Appraisal cycle" className="flex flex-wrap gap-1.5">
              {cycles.slice(0, 4).map((c) => (
                <Link
                  key={c.id}
                  href={href(c.id)}
                  aria-current={c.id === cycle.id ? "page" : undefined}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${c.id === cycle.id ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-lavender hover:ring-periwinkle"}`}
                >
                  {c.half} {String(c.fy_start).slice(2)}-{String((c.fy_start + 1) % 100).padStart(2, "0")}
                </Link>
              ))}
            </nav>
          ) : undefined
        }
      />

      <Card className="flex flex-wrap items-center gap-3 py-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-sky/25 text-navy">
          <CalendarRange className="size-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-navy">{label}</p>
          <p className="text-xs text-graphite/65">
            Reviews {day(cycle.review_from)} – {day(cycle.review_to)} · {participantsLabel(cycle.departments)}
            {cycle.note ? ` · ${cycle.note}` : ""}
          </p>
        </div>
        <Chip tone={CYCLE_STATE[state].tone} dot>
          {CYCLE_STATE[state].label}
        </Chip>
      </Card>

      {!participant && me.role !== "super_admin" && (
        <Card>
          <p className="text-sm text-graphite/75">
            You&apos;re not part of this cycle: it covers {participantsLabel(cycle.departments).replace("Everyone", "everyone who joined by the end of the half")}.
          </p>
        </Card>
      )}

      {participant && (
        <section className="flex flex-col gap-2">
          <SectionLabel>My appraisal</SectionLabel>
          <Card>
            <Steps self={Boolean(mine?.self_submitted_at)} manager={Boolean(mine?.manager_submitted_at)} closed={state === "closed"} />
            <div className="mt-4 border-t border-lavender/70 pt-4">
              {mine?.self_submitted_at ? (
                <ReviewBlock title="My self-review" rating={mine.self_rating} comment={mine.self_comment} when={mine.self_submitted_at} labels={cycle.rating_labels} />
              ) : state === "open" ? (
                <ReviewForm cycleId={cycle.id} mode="self" labels={cycle.rating_labels} />
              ) : (
                <p className="text-sm text-graphite/70">
                  {state === "upcoming"
                    ? `Your self-review opens on ${day(cycle.review_from)}.`
                    : state === "ended"
                      ? "The review window has ended. Ask HR to extend it if you still need to submit."
                      : "This cycle closed without a self-review from you."}
                </p>
              )}
            </div>
            <div className="mt-4 border-t border-lavender/70 pt-4">
              {state === "closed" && mine?.manager_submitted_at ? (
                <ReviewBlock title={`Manager's review${mine.reviewer_name ? ` · ${mine.reviewer_name}` : ""}`} rating={mine.manager_rating} comment={mine.manager_comment} when={mine.manager_submitted_at} labels={cycle.rating_labels} />
              ) : (
                <p className="text-sm text-graphite/70">
                  {me.manager_id === null
                    ? "You have no manager on record, so there's no manager review."
                    : mine?.manager_submitted_at
                      ? "Your manager has reviewed you. You'll see the rating when HR closes the cycle."
                      : state === "closed"
                        ? "Your manager didn't submit a review in this cycle."
                        : "Your manager reviews you after your self-review."}
                </p>
              )}
            </div>
          </Card>
        </section>
      )}

      {team.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionLabel>My team · {team.filter((t) => t.manager_submitted).length}/{team.length} reviewed</SectionLabel>
          <Card className="p-2 sm:p-3">
            <ul className="divide-y divide-lavender/70">
              {team.map((t) => (
                <li key={t.employee_id}>
                  <Link
                    href={href(cycle.id, t.employee_id)}
                    aria-current={member?.employee_id === t.employee_id ? "page" : undefined}
                    className={`group flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-arctic ${member?.employee_id === t.employee_id ? "bg-arctic" : ""}`}
                  >
                    <Avatar name={t.full_name} src={t.photo_url} size={36} presence={presence[t.employee_id]} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-navy">{t.full_name}</span>
                      <span className="block truncate text-xs text-graphite/60">{t.is_direct ? "Reports to you" : "In your team"}</span>
                    </span>
                    <Chip tone={t.manager_submitted ? "success" : t.self_submitted ? "warning" : "neutral"}>
                      {t.manager_submitted ? "Reviewed" : t.self_submitted ? (t.is_direct ? "Your review next" : "Manager review next") : "Self-review pending"}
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

      {member && (
        <section className="flex flex-col gap-2">
          <SectionLabel right={<Link href={href(cycle.id)} className="text-xs font-bold text-navy/70 hover:text-navy">Back to mine</Link>}>
            {member.full_name}
          </SectionLabel>
          <Card>
            {memberReview?.self_submitted_at ? (
              <ReviewBlock title="Self-review" rating={memberReview.self_rating} comment={memberReview.self_comment} when={memberReview.self_submitted_at} labels={cycle.rating_labels} />
            ) : (
              <p className="text-sm text-graphite/70">No self-review yet.</p>
            )}
            <div className="mt-4 border-t border-lavender/70 pt-4">
              {memberReview?.manager_submitted_at ? (
                <ReviewBlock title={`Manager's review${memberReview.reviewer_name ? ` · ${memberReview.reviewer_name}` : ""}`} rating={memberReview.manager_rating} comment={memberReview.manager_comment} when={memberReview.manager_submitted_at} labels={cycle.rating_labels} />
              ) : member.is_direct && memberReview?.self_submitted_at && state === "open" ? (
                <ReviewForm cycleId={cycle.id} employeeId={member.employee_id} mode="manager" firstName={member.full_name.split(" ")[0]} labels={cycle.rating_labels} />
              ) : (
                <p className="text-sm text-graphite/70">
                  {!member.is_direct
                    ? "Their direct manager writes this review."
                    : !memberReview?.self_submitted_at
                      ? "You can review them once they've sent their self-review."
                      : state === "upcoming"
                        ? `Reviews open on ${day(cycle.review_from)}.`
                        : "The review window is over. Ask HR to extend it."}
                </p>
              )}
            </div>
          </Card>
        </section>
      )}

      {badgesOn && evidenceFor && (
        <section className="flex flex-col gap-2">
          <SectionLabel>
            Badge evidence · {evidenceFor.id === me.id ? "mine" : evidenceFor.name.split(" ")[0]} · {cycle.half} ({day(period.from)} – {day(period.to)})
          </SectionLabel>
          <Card>
            {summary.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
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
              <EmptyState icon={Award} title="No badges in this half" subtitle="Badges given during the half appear here as evidence for the review." />
            )}
          </Card>
        </section>
      )}

      {hr && progress && (
        <section className="flex flex-col gap-2">
          <SectionLabel>
            Progress · self-reviews {progress.filter((p) => p.self_submitted).length}/{progress.length} · manager reviews{" "}
            {progress.filter((p) => p.manager_submitted).length}/{progress.length}
          </SectionLabel>
          <Card className="p-2 sm:p-3">
            <p className="px-2.5 pb-2 pt-1 text-xs text-graphite/60">HR sees who has submitted. What people wrote stays between them and their managers.</p>
            <ul className="divide-y divide-lavender/70">
              {progress.map((p) => (
                <li key={p.employee_id} className="flex flex-wrap items-center gap-2 px-2.5 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy">{p.full_name}</span>
                    <span className="block truncate text-xs text-graphite/60">{p.manager_name ? `Manager: ${p.manager_name}` : "No manager"}</span>
                  </span>
                  <Chip tone={p.self_submitted ? "success" : "neutral"}>Self {p.self_submitted ? "done" : "pending"}</Chip>
                  <Chip tone={p.manager_submitted ? "success" : "neutral"}>Manager {p.manager_submitted ? "done" : "pending"}</Chip>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {hr && (
        <section className="flex flex-col gap-2">
          <SectionLabel>Run cycles</SectionLabel>
          {state !== "closed" && (
            <Card className="flex flex-col gap-4">
              <p className="text-sm font-bold text-navy">{label}: change or close</p>
              <ScheduleCycleForm
                halves={halves}
                departments={departments}
                initial={{
                  fy: cycle.fy_start,
                  half: cycle.half,
                  from: cycle.review_from,
                  to: cycle.review_to,
                  note: cycle.note,
                  departments: cycle.departments,
                  labels: cycle.rating_labels,
                  started: (progress ?? []).some((p) => p.self_submitted),
                }}
              />
              <div className="border-t border-lavender/70 pt-4">
                <CycleAdminActions cycleId={cycle.id} label={label} canCancel={(progress ?? []).every((p) => !p.self_submitted)} />
              </div>
            </Card>
          )}
          {halves.some((h) => !h.taken) && (
            <Card className="flex flex-col gap-3">
              <p className="text-sm font-bold text-navy">Schedule another cycle</p>
              <ScheduleCycleForm halves={halves} departments={departments} />
            </Card>
          )}
        </section>
      )}

      {roadmap}
    </div>
  );
}

function Steps({ self, manager, closed }: { self: boolean; manager: boolean; closed: boolean }) {
  const steps = [
    ["Self-review", self],
    ["Manager review", manager],
    ["Result", closed],
  ] as const;
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold">
      {steps.map(([name, done], i) => (
        <li key={name} className="flex items-center gap-1.5">
          {done ? <CheckCircle2 className="size-4 text-emerald" strokeWidth={2.2} /> : <Circle className="size-4 text-navy/30" strokeWidth={2.2} />}
          <span className={done ? "text-navy" : "text-graphite/55"}>{name}</span>
          {i < steps.length - 1 && <ChevronRight className="size-3.5 text-navy/30" />}
        </li>
      ))}
    </ol>
  );
}

function ReviewBlock({ title, rating, comment, when, labels }: { title: string; rating: number | null; comment: string | null; when: string; labels: string[] }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-navy">{title}</p>
        {rating && (
          <Chip tone="badge">
            {rating}/5 · {ratingLabel(labels, rating)}
          </Chip>
        )}
      </div>
      {comment && <p className="mt-1.5 whitespace-pre-line text-sm text-graphite/80">{comment}</p>}
      <p className="mt-1 text-xs text-graphite/55">Submitted {formatDate(when)}</p>
    </div>
  );
}
