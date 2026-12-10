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
    const parent = p.manager_id && ids.has(p.manager_id) ? p.manager_id : null;
    children.set(parent, [...(children.get(parent) ?? []), p]);
  }
  const managerOf = new Map(people.map((p) => [p.id, p.manager_id]));
  const myPath = new Set<string>();
  for (let id = managerOf.get(me.id) ?? null; id; id = managerOf.get(id) ?? null) myPath.add(id);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Structure" title="Org chart" subtitle="Reporting lines across Venxr. Tap anyone to open their profile." />
      <Link
        href="/people"
        className="flex items-center gap-2.5 rounded-full bg-white px-4 py-3 text-sm text-graphite/60 shadow-venxr ring-1 ring-lavender transition-colors hover:ring-periwinkle"
      >
        <Search className="size-4 text-navy/60" strokeWidth={2} /> Search people directory
      </Link>
      <Card>
        <Tree nodes={children.get(null) ?? []} childrenOf={children} expanded={myPath} meId={me.id} depth={0} />
      </Card>
    </div>
  );
}

function Tree({
  nodes,
  childrenOf,
  expanded,
  meId,
  depth,
}: {
  nodes: Person[];
  childrenOf: Map<string | null, Person[]>;
  expanded: Set<string>;
  meId: string;
  depth: number;
}) {
  return (
    <ul className={depth > 0 ? "ml-4 border-l border-periwinkle/60 pl-3.5" : "flex flex-col gap-1"}>
      {nodes.map((p) => {
        const kids = childrenOf.get(p.id) ?? [];
        const isMe = p.id === meId;
        const row = (
          <Link
            href={`/people/${p.id}`}
            className={`flex flex-1 items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors ${
              isMe ? "bg-lavender/75 ring-1 ring-periwinkle" : "hover:bg-arctic"
            }`}
          >
            <Avatar name={p.full_name} src={p.photo_url} size={36} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-navy">
                <span className="truncate">{p.full_name}</span>
                {isMe && <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold text-white">You</span>}
              </span>
              <span className="block truncate text-xs text-graphite/65">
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
                  <ChevronRight
                    className="size-4 shrink-0 text-navy/60 transition-transform group-open:rotate-90 group-open:text-navy"
                    strokeWidth={2.2}
                    aria-hidden
                  />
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
