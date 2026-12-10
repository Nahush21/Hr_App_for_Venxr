import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronLeft, Pencil, ShieldCheck } from "lucide-react";
import { ProfileView } from "@/components/profile/profile-view";
import { SalaryCard } from "@/components/profile/salary-card";
import { Card, Chip } from "@/components/ui";
import { istDate } from "@/lib/format";
import { getProfile } from "@/lib/people";
import { can } from "@/lib/roles";
import { canViewSalaryAndPayslips, isPayslipWindowOpen, istDayOfMonth } from "@/lib/salary";
import { getEmployeeCompensation } from "@/lib/salary-server";
import { requireEmployee } from "@/lib/session";
import { ResetPasswordCard } from "./reset-password";

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const today = istDate();
  const [me, profile] = await Promise.all([requireEmployee(), getProfile(id)]);
  if (!profile) notFound();

  const { person, leaveBalances } = profile;
  const isSelf = person.id === me.id;
  const isSuperAdmin = can(me.role, "configureCompany");
  const isHr = can(me.role, "manageEmployees");
  const windowOpen = isPayslipWindowOpen(today);
  const canReadComp = canViewSalaryAndPayslips(me.role, me.id, person.id, today);
  const compensation = canReadComp
    ? await getEmployeeCompensation(person.id)
    : { salary: null, payslips: [] };
  const canReset = isHr && !isSelf && (person.role !== "super_admin" || isSuperAdmin);
  const showLeavePanel = leaveBalances.length > 0 && (isSelf || isHr || can(me.role, "viewTeam"));
  const hasSidebar = isHr || canReset || showLeavePanel;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <Link
        href="/people"
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> People
      </Link>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className={`flex flex-col gap-5 ${hasSidebar ? "lg:col-span-7" : "lg:col-span-8"}`}>
          <ProfileView {...profile} />
          <SalaryCard
            employeeId={person.id}
            employeeName={person.full_name}
            employeeTitle={person.designation}
            salary={compensation.salary}
            payslips={compensation.payslips}
            isSelf={isSelf}
            isAdmin={isHr}
            windowOpen={windowOpen}
            istDay={istDayOfMonth(today)}
            defaultMonth={today.slice(0, 7)}
          />
        </div>
        {hasSidebar && (
          <div className="flex flex-col gap-4 lg:col-span-5">
            {isHr && (
              <Card className="flex flex-col gap-3 border border-lavender">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-navy/60">
                    <ShieldCheck className="size-3.5 text-navy" />
                    {isSuperAdmin ? "Super Admin Controls" : "HR Controls"}
                  </span>
                  <Chip tone={isSuperAdmin ? "badge" : "success"}>{isSuperAdmin ? "Super-admin" : "HR"}</Chip>
                </div>
                <Link
                  href={`/admin/employees/${person.id}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white transition-colors hover:bg-navy/92"
                >
                  <Pencil className="size-4" strokeWidth={2} />
                  {isSuperAdmin ? "Edit details, manager or role" : "Edit employee & reporting line"}
                </Link>
                {(person.role === "admin" || person.role === "hr_exec") && !isSuperAdmin && (
                  <p className="text-[11px] text-graphite/60">
                    Only a super-admin can change HR-admin or HR-exec role rights or reset another super-admin&apos;s password.
                  </p>
                )}
              </Card>
            )}

            {showLeavePanel && (
              <Card className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy">
                    <CalendarDays className="size-4 text-navy" /> Leave balances
                  </span>
                  <Chip tone="neutral">{today.slice(0, 4)}</Chip>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                  {leaveBalances.map((b) => (
                    <div key={b.id} className="rounded-2xl bg-arctic p-3 ring-1 ring-lavender">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy/60">{b.name}</p>
                      <p className="mt-1 font-heading text-xl font-bold text-navy tabular-nums">{b.remaining}</p>
                      <p className="text-[11px] text-graphite/60 tabular-nums">
                        {b.used} used of {b.entitled}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {canReset && <ResetPasswordCard employeeId={person.id} firstName={person.full_name.split(" ")[0]} />}
          </div>
        )}
      </div>
    </div>
  );
}
