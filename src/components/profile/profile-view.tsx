import Link from "next/link";
import { Avatar, Card, Chip, Field } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";
import type { Employee } from "@/lib/types";

type Person = Pick<Employee, "id" | "full_name" | "photo_url" | "designation">;

export function ProfileView({ person, manager, reports }: { person: Employee; manager: Person | null; reports: Person[] }) {
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-2 py-6 text-center">
        <Avatar name={person.full_name} src={person.photo_url} size={88} />
        <h1 className="mt-2 text-xl font-bold">{person.full_name}</h1>
        <p className="text-sm text-graphite/70">{person.designation ?? "—"}</p>
        <Chip>{ROLE_LABEL[person.role]}</Chip>
      </Card>

      <Card>
        <dl>
          <Field label="Email" value={person.email} />
          <Field label="Department" value={person.department} />
          <Field
            label="Manager"
            value={manager ? <Link className="text-navy underline" href={`/people/${manager.id}`}>{manager.full_name}</Link> : null}
          />
          <Field label="Joined" value={formatDate(person.joining_date)} />
          {person.phone && <Field label="Phone" value={person.phone} />}
        </dl>
      </Card>

      {reports.length > 0 && (
        <Card>
          <h2 className="mb-2 font-bold">Direct reports ({reports.length})</h2>
          <PeopleList people={reports} />
        </Card>
      )}

      <Card>
        <h2 className="font-bold">Badges</h2>
        <p className="mt-1 text-sm text-graphite/70">Badges awarded to {person.full_name.split(" ")[0]} will appear here (build step 6).</p>
      </Card>
    </div>
  );
}

export function PeopleList({ people }: { people: Person[] }) {
  return (
    <ul className="divide-y divide-lavender">
      {people.map((p) => (
        <li key={p.id}>
          <Link href={`/people/${p.id}`} className="flex items-center gap-3 py-3">
            <Avatar name={p.full_name} src={p.photo_url} />
            <span className="min-w-0">
              <span className="block truncate font-medium text-graphite">{p.full_name}</span>
              <span className="block truncate text-sm text-graphite/70">{p.designation ?? "—"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
