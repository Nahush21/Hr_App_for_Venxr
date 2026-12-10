import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Avatar, Card, PageHeader } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

type Person = { id: string; full_name: string; designation: string | null; department: string | null; photo_url: string | null; manager_id: string | null };

export default async function OrgChartPage() {
  const me = await requireEmployee();
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("id,full_name,designation,department,photo_url,manager_id")
    .eq("active", true)
    .neq("role", "super_admin")
    .order("full_name")
    .returns<Person[]>();
  const people = data ?? [];
  const ids = new Set(people.map((p) => p.id));
  const children = new Map<string | null, Person[]>();
  for (const p of people) {
    // Someone whose manager isn't listed is shown at the top level.
    const parent = p.manager_id && ids.has(p.manager_id) ? p.manager_id : null;
    children.set(parent, [...(children.get(parent) ?? []), p]);
  }
  // People on the path to me start expanded.
  const managerOf = new Map(people.map((p) => [p.id, p.manager_id]));
  const myPath = new Set<string>();
  for (let id = managerOf.get(me.id) ?? null; id; id = managerOf.get(id) ?? null) myPath.add(id);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Org chart" subtitle="Who reports to whom. Tap a person to open their profile." />
      <Link href="/people" className="flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm text-graphite/70 ring-1 ring-lavender">
        <Search className="size-5 text-navy" strokeWidth={2} /> Search people
      </Link>
      <Card>
        <Tree nodes={children.get(null) ?? []} childrenOf={children} expanded={myPath} meId={me.id} depth={0} />
      </Card>
    </div>
  );
}

function Tree({ nodes, childrenOf, expanded, meId, depth }: { nodes: Person[]; childrenOf: Map<string | null, Person[]>; expanded: Set<string>; meId: string; depth: number }) {
  return (
    <ul className={depth > 0 ? "ml-4 border-l border-lavender pl-3" : ""}>
      {nodes.map((p) => {
        const kids = childrenOf.get(p.id) ?? [];
        const row = (
          <Link href={`/people/${p.id}`} className={`flex flex-1 items-center gap-3 rounded-2xl py-2 ${p.id === meId ? "bg-lavender px-2" : ""}`}>
            <Avatar name={p.full_name} src={p.photo_url} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-graphite">
                {p.full_name}
                {p.id === meId ? " (you)" : ""}
              </span>
              <span className="block truncate text-xs text-graphite/70">
                {p.designation ?? "—"}
                {kids.length > 0 ? ` · ${kids.length} report${kids.length > 1 ? "s" : ""}` : ""}
              </span>
            </span>
          </Link>
        );
        return (
          <li key={p.id}>
            {kids.length === 0 ? (
              <div className="flex items-center pl-6">{row}</div>
            ) : (
              <details open={depth === 0 || expanded.has(p.id)} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-5 shrink-0 text-navy transition-transform group-open:rotate-90" strokeWidth={2} aria-hidden />
                  {row}
                </summary>
                <Tree nodes={kids} childrenOf={childrenOf} expanded={expanded} meId={meId} depth={depth + 1} />
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
