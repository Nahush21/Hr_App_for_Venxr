import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { LocationConsentCard } from "@/components/location-consent";
import { ProfileView } from "@/components/profile/profile-view";
import { SalaryCard } from "@/components/profile/salary-card";
import { Button, Card, PageHeader } from "@/components/ui";
import { istDate } from "@/lib/format";
import { getProfile } from "@/lib/people";
import { can } from "@/lib/roles";
import { canViewSalaryAndPayslips, isPayslipWindowOpen, istDayOfMonth } from "@/lib/salary";
import { getEmployeeCompensation } from "@/lib/salary-server";
import { requireEmployee } from "@/lib/session";

export default async function MePage() {
  const me = await requireEmployee();
  const today = istDate();
  const isAdmin = can(me.role, "manageEmployees");
  const windowOpen = isPayslipWindowOpen(today);
  const canReadComp = canViewSalaryAndPayslips(me.role, me.id, me.id, today);

  const [profile, compensation] = await Promise.all([
    getProfile(me.id),
    canReadComp ? getEmployeeCompensation(me.id) : Promise.resolve({ salary: null, payslips: [] }),
  ]);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Account" title="My profile" subtitle="Your personal details, compensation, location privacy, and security." />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5 lg:col-span-7">
          {profile && <ProfileView {...profile} />}
          <SalaryCard
            employeeId={me.id}
            employeeName={me.full_name}
            employeeTitle={me.designation}
            salary={compensation.salary}
            payslips={compensation.payslips}
            isSelf={true}
            isAdmin={isAdmin}
            windowOpen={windowOpen}
            istDay={istDayOfMonth(today)}
            defaultMonth={today.slice(0, 7)}
          />
        </div>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <LocationConsentCard consentAt={me.location_consent_at} />
          <Card className="flex flex-col gap-2.5">
            <h2 className="text-sm font-bold">Security & session</h2>
            <Link
              href="/set-password"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy ring-1 ring-periwinkle transition-colors hover:bg-arctic"
            >
              <KeyRound className="size-4" strokeWidth={2} /> Change password
            </Link>
            <form action="/auth/signout" method="post">
              <Button variant="danger" className="w-full">
                <LogOut className="size-4" strokeWidth={2} /> Sign out
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
