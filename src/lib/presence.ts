// Today's presence dot next to a person (decision-log #21). The database returns only the status.

export type Presence = "office" | "wfh" | "leave" | "out";

export const PRESENCE_ORDER: Presence[] = ["office", "wfh", "leave", "out"];

export const PRESENCE: Record<Presence, { label: string; dot: string }> = {
  office: { label: "In office", dot: "bg-emerald" },
  wfh: { label: "Working from home", dot: "bg-lilac" },
  leave: { label: "On leave", dot: "bg-amber" },
  out: { label: "Not checked in", dot: "bg-white ring-[1.5px] ring-inset ring-graphite/40" },
};

export function isPresence(value: unknown): value is Presence {
  return typeof value === "string" && (PRESENCE_ORDER as string[]).includes(value);
}

export type PresenceMap = Record<string, Presence>;

/** Rows from presence_today() as a lookup; unknown statuses are dropped. */
export function toPresenceMap(rows: { employee_id: string; status: string }[] | null | undefined): PresenceMap {
  const map: PresenceMap = {};
  for (const r of rows ?? []) if (isPresence(r.status)) map[r.employee_id] = r.status;
  return map;
}

type OrgRow = { id: string; manager_id: string | null };

/**
 * Who the Home "Team today" card lists:
 * HR, HR exec and the super-admin → everyone; a manager → everyone below them;
 * anyone else → their manager and teammates (same manager). Never yourself.
 */
export function teamTodayScope(me: { id: string; role: string; manager_id: string | null }, people: OrgRow[]): Set<string> {
  if (me.role === "admin" || me.role === "hr_exec" || me.role === "super_admin") {
    return new Set(people.filter((p) => p.id !== me.id).map((p) => p.id));
  }
  const below = reportsBelow(me.id, people);
  if (me.role === "manager" && below.size > 0) return below;

  const scope = new Set(below);
  if (me.manager_id) {
    scope.add(me.manager_id);
    for (const p of people) if (p.manager_id === me.manager_id && p.id !== me.id) scope.add(p.id);
  }
  return scope;
}

/** Everyone below this person in the reporting tree (direct and indirect reports). */
export function reportsBelow(id: string, people: OrgRow[]): Set<string> {
  const childrenOf = new Map<string, string[]>();
  for (const p of people) if (p.manager_id) childrenOf.set(p.manager_id, [...(childrenOf.get(p.manager_id) ?? []), p.id]);
  const below = new Set<string>();
  const stack = [...(childrenOf.get(id) ?? [])];
  while (stack.length) {
    const next = stack.pop()!;
    if (below.has(next) || next === id) continue;
    below.add(next);
    stack.push(...(childrenOf.get(next) ?? []));
  }
  return below;
}
