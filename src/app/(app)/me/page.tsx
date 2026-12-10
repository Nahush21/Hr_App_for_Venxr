import Link from "next/link";
import { Award, CalendarCog, ChevronRight, ClipboardCheck, Download, KeyRound, LogOut, MapPin, Settings, ShieldCheck, Users, Wallet } from "lucide-react";
import { LocationConsentCard } from "@/components/location-consent";
import { ProfileView } from "@/components/profile/profile-view";
import { SalaryCard } from "@/components/profile/salary-card";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { istDate } from "@/lib/format";
import { getProfile } from "@/lib/people";
import { can } from "@/lib/roles";
import { canViewSalaryAndPayslips, isPayslipWindowOpen, istDayOfMonth } from "@/lib/salary";
import { getEmployeeCompensation } from "@/lib/salary-server";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function MePage() {
  const me = await requireEmployee();
  const today = istDate();
  const isSuperAdmin = can(me.role, "configureCompany");
  const isHr = can(me.role, "manageEmployees");
  const isManager = !isHr && can(me.role, "viewTeam");
  const windowOpen = isPayslipWindowOpen(today);
  const canReadComp = canViewSalaryAndPayslips(me.role, me.id, me.id, today);

  const supabase = await createClient();
  const [profile, compensation, counts] = await Promise.all([
    getProfile(me.id),
    canReadComp ? getEmployeeCompensation(me.id) : Promise.resolve({ salary: null, payslips: [] }),
    isHr
      ? Promise.all([
          supabase.from("employees").select("id", { count: "exact", head: true }).eq("active", true),
          supabase.from("offices").select("id", { count: "exact", head: true }),
          supabase.from("requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        ])
      : Promise.resolve(null),
  ]);

  const activeStaff = counts?.[0]?.count ?? 0;
  const officeCount = counts?.[1]?.count ?? 0;
  const pendingCount = counts?.[2]?.count ?? 0;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow={isSuperAdmin ? "Super Admin · Account" : isHr ? "HR Admin · Account" : "Account"}
        title="My profile"
        subtitle={
          isSuperAdmin
            ? "Company geofences, role assignment, HR administration, payroll, and security."
            : isHr
              ? "HR operations, leave policies, payroll administration, and personal details."
              : "Your personal details, compensation, location privacy, and security."
        }
      />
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
            isAdmin={isHr}
            windowOpen={windowOpen}
            istDay={istDayOfMonth(today)}
            defaultMonth={today.slice(0, 7)}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {isSuperAdmin && (
            <Card className="border-0 bg-gradient-to-br from-navy via-[#121f6e] to-[#2347b8] text-white shadow-venxr-lg">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 text-sky">
                    <ShieldCheck className="size-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky">Super Admin Authority</p>
                    <h2 className="text-base font-bold text-white">Company &amp; security controls</h2>
                  </div>
                </div>
                <Chip tone="badge">{activeStaff} staff</Chip>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-white/80">
                Full control over office geofence maps, HR-admin role assignment, feature rollouts, employee salaries, and all company policies.
              </p>
              <div className="mt-3.5 flex flex-col gap-2">
                <ProfileActionLink
                  dark
                  href="/attendance#office-locations"
                  icon={MapPin}
                  label="Location-based attendance & offices"
                  meta={`${officeCount} ${officeCount === 1 ? "office" : "offices"} on map`}
                />
                <ProfileActionLink
                  dark
                  href="/admin"
                  icon={Settings}
                  label="Admin console & feature flags"
                  meta="Rollouts & company overview"
                />
                <ProfileActionLink
                  dark
                  href="/admin/employees"
                  icon={Users}
                  label="Assign roles, staff & reporting tree"
                  meta="Grant HR-admin & edit staff"
                />
                <ProfileActionLink
                  dark
                  href="/admin/leave"
                  icon={CalendarCog}
                  label="Leave quotas & WFH policy"
                  meta={`${pendingCount} pending approvals`}
                />
                <ProfileActionLink
                  dark
                  href="/people"
                  icon={Wallet}
                  label="Employee payroll & salaries"
                  meta="View & manage under any profile"
                />
              </div>
            </Card>
          )}

          {!isSuperAdmin && isHr && (
            <Card className="border border-periwinkle bg-white">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-navy text-white">
                    <Users className="size-4.5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy/55">HR Admin Workspace</p>
                    <h2 className="text-base font-bold text-navy">People, policies &amp; payroll</h2>
                  </div>
                </div>
                <Chip tone="success">{activeStaff} staff</Chip>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-graphite/65">
                Onboard employees, configure leave quotas &amp; WFH limits, manage salaries &amp; payslips anytime, and act as fallback approver.
              </p>
              <div className="mt-3.5 flex flex-col gap-2">
                <ProfileActionLink
                  href="/admin/employees"
                  icon={Users}
                  label="Manage employees & CSV import"
                  meta="Reporting lines & onboarding"
                />
                <ProfileActionLink
                  href="/people"
                  icon={Wallet}
                  label="Manage employee salaries & payslips"
                  meta="Open any profile to set pay"
                />
                <ProfileActionLink
                  href="/admin/leave"
                  icon={CalendarCog}
                  label="Leave types, quotas & WFH limits"
                  meta="Proration & company settings"
                />
                <ProfileActionLink
                  href="/approvals"
                  icon={ClipboardCheck}
                  label="All pending approvals"
                  meta={`${pendingCount} awaiting action`}
                />
                <ProfileActionLink
                  href="/team/attendance.csv"
                  icon={Download}
                  label="Download attendance CSV & team view"
                  meta="Monthly payroll export"
                  nativeLink
                />
              </div>
            </Card>
          )}

          {isManager && (
            <Card className="border border-lavender bg-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy/55">Manager Workspace</p>
              <h2 className="mt-0.5 text-base font-bold text-navy">Your team controls</h2>
              <div className="mt-3 flex flex-col gap-2">
                <ProfileActionLink href="/team" icon={Users} label="My team attendance" meta="See who is in, WFH, or away" />
                <ProfileActionLink href="/approvals" icon={ClipboardCheck} label="Leave, WFH & fix approvals" meta="Review direct-report requests" />
                <ProfileActionLink href="/badges" icon={Award} label="Award team badges" meta="Recognise teammates" />
              </div>
            </Card>
          )}

          <LocationConsentCard consentAt={me.location_consent_at} />
          <Card className="flex flex-col gap-2.5">
            <h2 className="text-sm font-bold">Security &amp; session</h2>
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

function ProfileActionLink({
  href,
  icon: Icon,
  label,
  meta,
  dark = false,
  nativeLink = false,
}: {
  href: string;
  icon: typeof Users;
  label: string;
  meta: string;
  dark?: boolean;
  nativeLink?: boolean;
}) {
  const cls = `group flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
    dark
      ? "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/18"
      : "bg-arctic text-navy ring-1 ring-lavender hover:border-periwinkle hover:bg-lavender/40"
  }`;
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${
            dark ? "bg-white/15 text-sky" : "bg-white text-navy ring-1 ring-lavender"
          }`}
        >
          <Icon className="size-4" strokeWidth={2} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-bold">{label}</span>
          <span className={`block truncate text-[11px] ${dark ? "text-white/70" : "text-graphite/60"}`}>{meta}</span>
        </span>
      </span>
      <ChevronRight className={`size-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${dark ? "text-white/70" : "text-navy/45"}`} />
    </>
  );

  if (nativeLink) {
    return (
      <a href={href} className={cls}>
        {body}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}
