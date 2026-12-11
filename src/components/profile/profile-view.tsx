import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BadgeMark } from "@/components/badge-chip";
import { PresenceDot, PresenceLegend } from "@/components/presence";
import { Avatar, Card, Chip, Field } from "@/components/ui";
import { awardLine, timeAgo, type FeedAward } from "@/lib/badges";
import { formatDate } from "@/lib/format";
import { PRESENCE, type PresenceMap } from "@/lib/presence";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import type { Employee } from "@/lib/types";

type Person = Pick<Employee, "id" | "full_name" | "photo_url" | "designation">;

const ROLE_SCOPE: Record<Role, { tone: "badge" | "warning" | "success" | "neutral"; note: string }> = {
  super_admin: { tone: "badge", note: "Full authority · Company offices, roles, feature flags & HR" },
  admin: { tone: "success", note: "HR Admin · People, leave policies, payroll & all approvals" },
  hr_exec: { tone: "success", note: "HR Exec · People, leave policies, payroll & all approvals" },
  manager: { tone: "warning", note: "Team lead · Direct-report attendance, approvals & badges" },
  employee: { tone: "neutral", note: "Standard access · Attendance, leave, WFH & expenses" },
};

export function ProfileView({
  person,
  manager,
  reports,
  badges = [],
  presence = {},
  photoControl,
}: {
  person: Employee;
  manager: Person | null;
  reports: Person[];
  badges?: FeedAward[];
  presence?: PresenceMap;
  /** My own profile only: change or remove the photo. */
  photoControl?: React.ReactNode;
}) {
  const scope = ROLE_SCOPE[person.role];
  const status = presence[person.id];
  return (
    <div className="flex flex-col gap-5">
      <Card className="relative overflow-hidden p-0">
        <div className="h-20 bg-navy bg-architectural-grid-dark" aria-hidden />
        <div className="-mt-11 flex flex-col items-center px-6 pb-6 text-center">
          <div className="rounded-full bg-white p-1.5 shadow-sm">
            <Avatar name={person.full_name} src={person.photo_url} size={84} bg="bg-lavender" presence={status} />
          </div>
          {photoControl}
          <h1 className="mt-3 text-xl font-bold tracking-tight">{person.full_name}</h1>
          <p className="mt-0.5 text-sm text-graphite/65">{person.designation ?? "Team member"}</p>
          <div className="mt-3 flex flex-col items-center gap-1.5">
            <div className="flex flex-wrap justify-center gap-1.5">
              <Chip tone={scope.tone}>{ROLE_LABEL[person.role]}</Chip>
              {person.is_founder && <Chip tone="badge">Founder</Chip>}
            </div>
            <p className="text-[11px] font-medium text-graphite/60">{scope.note}</p>
            {status && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy">
                <PresenceDot status={status} size={8} /> Today: {PRESENCE[status].label}
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-sm font-bold">Details</h2>
        <dl>
          <Field label="Email" value={person.email} />
          <Field label="Department" value={person.department} />
          <Field
            label="Manager"
            value={
              manager ? (
                <span className="inline-flex items-center gap-1.5">
                  {presence[manager.id] && <PresenceDot status={presence[manager.id]} size={8} />}
                  <Link className="font-semibold text-navy underline decoration-periwinkle underline-offset-4 hover:decoration-navy" href={`/people/${manager.id}`}>
                    {manager.full_name}
                  </Link>
                </span>
              ) : null
            }
          />
          <Field label="Joined" value={formatDate(person.joining_date)} />
          {person.date_of_birth && (
            <Field label="Birthday" value={formatDate(`${person.date_of_birth}T00:00:00+05:30`, { day: "numeric", month: "long" })} />
          )}
          {person.phone && <Field label="Phone" value={person.phone} />}
        </dl>
      </Card>

      {badges.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-bold">Badges ({badges.length})</h2>
          <ul className="flex flex-col gap-3">
            {badges.map((a) => (
              <li key={a.id} className="flex gap-3 rounded-2xl bg-arctic/80 p-3 ring-1 ring-lavender/75">
                <BadgeMark icon={a.icon} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy">{a.badge_name}</p>
                  <p className="mt-0.5 text-sm text-graphite/80">“{a.citation}”</p>
                  <p className="mt-1 text-xs text-graphite/55">
                    {awardLine(a)} · {timeAgo(a.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {reports.length > 0 && (
        <Card>
          <h2 className="mb-2 text-sm font-bold">Direct reports ({reports.length})</h2>
          <PeopleList people={reports} presence={presence} />
          <PresenceLegend className="mt-3 border-t border-lavender/70 pt-3" />
        </Card>
      )}
    </div>
  );
}

export function PeopleList({ people, grid = false, presence = {} }: { people: Person[]; grid?: boolean; presence?: PresenceMap }) {
  return (
    <ul className={grid ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "divide-y divide-lavender/75"}>
      {people.map((p) => (
        <li key={p.id}>
          <Link
            href={`/people/${p.id}`}
            className={`group flex items-center gap-3 rounded-2xl transition-colors hover:bg-arctic ${
              grid ? "p-3 ring-1 ring-lavender/60 hover:ring-periwinkle" : "-mx-2 px-2 py-3"
            }`}
          >
            <Avatar name={p.full_name} src={p.photo_url} size={40} presence={presence[p.id]} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-navy">{p.full_name}</span>
              <span className="block truncate text-xs text-graphite/65">{p.designation ?? "—"}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-navy/35 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
