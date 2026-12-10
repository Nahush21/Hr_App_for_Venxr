import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { ProfileView } from "@/components/profile/profile-view";
import { SalaryCard } from "@/components/profile/salary-card";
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

  const { person } = profile;
  const isSelf = person.id === me.id;
  const isHr = can(me.role, "manageEmployees");
  const windowOpen = isPayslipWindowOpen(today);
  const canReadComp = canViewSalaryAndPayslips(me.role, me.id, person.id, today);
  const compensation = canReadComp
    ? await getEmployeeCompensation(person.id)
    : { salary: null, payslips: [] };
  const canReset = isHr && !isSelf && (person.role !== "super_admin" || me.role === "super_admin");
  const hasActions = isHr || canReset;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <Link
        href="/people"
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> People
      </Link>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className={`flex flex-col gap-5 ${hasActions ? "lg:col-span-7" : "lg:col-span-8"}`}>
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
        {hasActions && (
          <div className="flex flex-col gap-4 lg:col-span-5">
            {isHr && (
              <Link
                href={`/admin/employees/${person.id}`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-lavender/80 px-5 text-sm font-bold text-navy ring-1 ring-periwinkle/60 transition-colors hover:bg-lavender"
              >
                <Pencil className="size-4" strokeWidth={2} /> Edit details, manager or role
              </Link>
            )}
            {canReset && <ResetPasswordCard employeeId={person.id} firstName={person.full_name.split(" ")[0]} />}
          </div>
        )}
      </div>
    </div>
  );
}
