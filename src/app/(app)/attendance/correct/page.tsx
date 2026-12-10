import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Clock } from "lucide-react";
import { Avatar, Card, Chip, EmptyState, PageHeader } from "@/components/ui";
import { fixableDays, formatHm, type Session } from "@/lib/attendance";
import { formatDate, formatTime } from "@/lib/format";
import { requireFeature } from "@/lib/guards";
import { canRegulariseFor, ROLE_LABEL, type Role } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { isIsoDate } from "@/lib/team";
import { RegulariseForm } from "../regularise-form";

// Attendance → Team → Correct: set a past day's times for one employee.
// hr_regularise() enforces the same rules; this page only shows the day first.

type Employee = { id: string; full_name: string; photo_url: string | null; designation: string | null; active: boolean; role: Role };
type PendingFix = { id: string; reg_check_in_at: string; reg_check_out_at: string; reason: string };

const STATUS_LABEL: Record<Session["status"], string> = {
  open: "In progress",
  closed: "Done",
  missed_punch: "Missed punch",
  regularised: "Regularised",
};

export default async function CorrectAttendancePage({ searchParams }: { searchParams: Promise<{ employee?: string; date?: string }> }) {
  const { me } = await requireFeature("regularisation");
  const { employee: employeeId, date } = await searchParams;
  if (!employeeId) notFound();
  if (employeeId === me.id) redirect("/attendance#fix");

  const supabase = await createClient();
  const range = fixableDays([]);
  const day = isIsoDate(date) && range.some((d) => d.date === date) ? date : range[0].date;
  const [{ data: employee }, { data: sessions }, { data: pending }] = await Promise.all([
    supabase.from("employees").select("id,full_name,photo_url,designation,active,role").eq("id", employeeId).maybeSingle<Employee>(),
    supabase
      .from("attendance_sessions")
      .select("id,work_date,mode,check_in_at,check_out_at,status,minutes")
      .eq("employee_id", employeeId)
      .gte("work_date", range[range.length - 1].date)
      .order("check_in_at")
      .returns<Session[]>(),
    supabase
      .from("requests")
      .select("id,reg_check_in_at,reg_check_out_at,reason")
      .eq("requester_id", employeeId)
      .eq("kind", "regularisation")
      .eq("status", "pending")
      .eq("start_date", day)
      .maybeSingle<PendingFix>(),
  ]);
  if (!employee) notFound();
  // hr_regularise() refuses the same people; this keeps the page from offering it.
  if (!canRegulariseFor(me, employee)) redirect(`/attendance?team=attendance&date=${day}#team`);

  const history = sessions ?? [];
  const fixable = fixableDays(history);
  const daySessions = history.filter((s) => s.work_date === day);
  const firstName = employee.full_name.split(" ")[0];
  const dayLabel = formatDate(`${day}T00:00:00+05:30`, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <Link
        href={`/attendance?team=attendance&date=${day}#team`}
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> Team attendance
      </Link>
      <PageHeader eyebrow="HR correction" title="Correct attendance" subtitle={`Set the actual times for any of the last ${fixable.length} days.`} />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <Card className="lg:col-span-5">
          <div className="flex items-center gap-3 border-b border-lavender/80 pb-4">
            <Avatar name={employee.full_name} src={employee.photo_url} size={42} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy">{employee.full_name}</p>
              <p className="truncate text-xs text-graphite/60">
                {employee.designation ?? "—"} · {ROLE_LABEL[employee.role]}
              </p>
            </div>
            {!employee.active && <Chip tone="neutral">Inactive</Chip>}
          </div>
          <h2 className="mt-4 mb-2 text-sm font-bold">Recorded on {dayLabel}</h2>
          {daySessions.length === 0 ? (
            <EmptyState icon={Clock} title="Nothing recorded" subtitle={`${firstName} didn't check in that day.`} />
          ) : (
            <ul className="divide-y divide-lavender/75 text-sm">
              {daySessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="tabular-nums text-navy">
                    {formatTime(s.check_in_at)} – {s.check_out_at ? formatTime(s.check_out_at) : "no check-out"}
                  </span>
                  <span className="flex items-center gap-2">
                    <Chip tone={s.status === "missed_punch" ? "danger" : s.status === "regularised" ? "warning" : "neutral"}>
                      {STATUS_LABEL[s.status]}
                    </Chip>
                    <span className="font-heading font-bold tabular-nums text-navy">{formatHm(s.minutes)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pending && (
            <p className="mt-4 rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]">
              {firstName} already asked for {formatTime(pending.reg_check_in_at)} – {formatTime(pending.reg_check_out_at)} (&ldquo;{pending.reason}&rdquo;).{" "}
              <Link href={`/requests/${pending.id}`} className="underline">
                Approve that request
              </Link>{" "}
              if it&apos;s right. Saving a correction here closes it.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6 lg:col-span-7">
          <h2 className="text-base font-bold">New times</h2>
          <p className="mt-1 mb-4 text-xs leading-relaxed text-graphite/65">
            The day&apos;s sessions are replaced by one session tagged Regularised. {firstName} is notified, and the old sessions are kept in the audit log.
          </p>
          <RegulariseForm key={day} days={fixable} initialDate={day} employee={{ id: employee.id, firstName }} />
        </Card>
      </div>
    </div>
  );
}
