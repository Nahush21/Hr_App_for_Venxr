"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Minus, Plus, Search, X } from "lucide-react";
import { PresenceLegend } from "@/components/presence";
import { Avatar } from "@/components/ui";
import type { Presence } from "@/lib/presence";

export type OrgPerson = {
  id: string;
  full_name: string;
  designation: string | null;
  department: string | null;
  email: string;
  phone: string | null;
  photo_url: string | null;
  manager_id: string | null;
  /** Today's status, for the dot on the card. */
  presence?: Presence;
};

const LEVEL_HEADER = [
  "bg-navy text-white",
  "bg-[#2557c8] text-white",
  "bg-sky text-navy",
  "bg-lavender text-navy",
];

function nameStartsWith(fullName: string, term: string): boolean {
  const lower = fullName.toLowerCase();
  if (lower.startsWith(term)) return true;
  return lower.split(/\s+/).some((part) => part.startsWith(term));
}

export function OrgTree({ people, meId }: { people: OrgPerson[]; meId: string }) {
  const [query, setQuery] = useState("");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const { roots, childrenOf, parentOf } = useMemo(() => {
    const ids = new Set(people.map((p) => p.id));
    const map = new Map<string | null, OrgPerson[]>();
    const parents = new Map<string, string | null>();
    for (const p of people) {
      const parent = p.manager_id && ids.has(p.manager_id) ? p.manager_id : null;
      map.set(parent, [...(map.get(parent) ?? []), p]);
      parents.set(p.id, parent);
    }
    return { roots: map.get(null) ?? [], childrenOf: map, parentOf: parents };
  }, [people]);

  const term = query.trim().toLowerCase();
  const matchedPeople = useMemo(() => {
    if (!term) return [];
    return people
      .filter((p) => nameStartsWith(p.full_name, term))
      .sort((a, b) => {
        const aStarts = a.full_name.toLowerCase().startsWith(term) ? 0 : 1;
        const bStarts = b.full_name.toLowerCase().startsWith(term) ? 0 : 1;
        return aStarts - bStarts || a.full_name.localeCompare(b.full_name);
      });
  }, [people, term]);

  const matchIds = useMemo(() => (term ? new Set(matchedPeople.map((p) => p.id)) : null), [matchedPeople, term]);

  // While searching, automatically expand any ancestor of a matched person so they stay visible in the tree.
  const effectiveCollapsed = useMemo(() => {
    if (!term && !focusedId) return collapsed;
    const expandedAncestors = new Set<string>();
    const targets = focusedId ? [focusedId] : matchedPeople.map((p) => p.id);
    for (const id of targets) {
      let cur = parentOf.get(id) ?? null;
      while (cur) {
        expandedAncestors.add(cur);
        cur = parentOf.get(cur) ?? null;
      }
    }
    const next = new Set(collapsed);
    for (const id of expandedAncestors) next.delete(id);
    return next;
  }, [collapsed, focusedId, matchedPeople, parentOf, term]);

  function toggle(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expandAll() {
    setCollapsed(new Set());
  }

  function collapseSecondLevel() {
    const ids = new Set<string>();
    for (const r of roots) {
      for (const child of childrenOf.get(r.id) ?? []) {
        if ((childrenOf.get(child.id) ?? []).length > 0) ids.add(child.id);
      }
    }
    setCollapsed(ids);
  }

  function focusPerson(person: OrgPerson) {
    setFocusedId(person.id);
    requestAnimationFrame(() => {
      document.getElementById(`org-node-${person.id}`)?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white px-4 shadow-venxr ring-1 ring-lavender focus-within:ring-navy">
            <Search className="size-4 shrink-0 text-navy/60" strokeWidth={2} />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setFocusedId(null);
              }}
              placeholder="Search people by name (e.g. H, Roh)…"
              aria-label="Search people in org chart"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm text-graphite outline-none placeholder:text-graphite/45"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFocusedId(null);
                }}
                aria-label="Clear search"
                className="flex size-7 items-center justify-center rounded-full text-navy/60 hover:bg-arctic hover:text-navy"
              >
                <X className="size-4" strokeWidth={2} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={expandAll}
              className="rounded-full bg-white px-3.5 py-2 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/60"
            >
              Expand all
            </button>
            <button
              type="button"
              onClick={collapseSecondLevel}
              className="rounded-full bg-white px-3.5 py-2 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/60"
            >
              Compact
            </button>
          </div>
        </div>

        {/* Live Matching People Results as User Types */}
        {term && (
          <div className="mt-2 overflow-hidden rounded-2xl bg-white shadow-venxr ring-1 ring-lavender">
            {matchedPeople.length === 0 ? (
              <p className="px-4 py-3 text-xs text-graphite/65">No people found starting with “{query.trim()}”.</p>
            ) : (
              <ul className="max-h-60 divide-y divide-lavender/70 overflow-y-auto">
                {matchedPeople.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-arctic">
                    <button
                      type="button"
                      onClick={() => focusPerson(p)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <Avatar name={p.full_name} src={p.photo_url} size={32} presence={p.presence} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-navy">
                          {p.full_name}
                          {p.id === meId ? " (You)" : ""}
                        </span>
                        <span className="block truncate text-xs text-graphite/65">
                          {p.designation ?? "Team member"}
                          {p.department ? ` · ${p.department}` : ""}
                        </span>
                      </span>
                    </button>
                    <Link
                      href={`/people/${p.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lavender/75 px-3 py-1 text-[11px] font-bold text-navy hover:bg-navy hover:text-white"
                    >
                      View <ArrowUpRight className="size-3" strokeWidth={2.2} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <PresenceLegend className="px-1" />

      {/* Scrollable Tree Canvas */}
      <div className="overflow-x-auto rounded-[1.75rem] bg-white p-6 shadow-venxr ring-1 ring-lavender/90">
        {roots.length === 0 ? (
          <p className="py-8 text-center text-sm text-graphite/65">No reporting hierarchy found yet.</p>
        ) : (
          <div className="inline-flex min-w-full flex-col items-center gap-10">
            {roots.map((root) => (
              <TopNode
                key={root.id}
                person={root}
                childrenOf={childrenOf}
                collapsed={effectiveCollapsed}
                onToggle={toggle}
                meId={meId}
                matches={matchIds}
                focusedId={focusedId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Root node with horizontal branching into Depth-1 leaders, matching the diagram layout. */
function TopNode({
  person,
  childrenOf,
  collapsed,
  onToggle,
  meId,
  matches,
  focusedId,
}: {
  person: OrgPerson;
  childrenOf: Map<string | null, OrgPerson[]>;
  collapsed: Set<string>;
  onToggle: (id: string) => void;
  meId: string;
  matches: Set<string> | null;
  focusedId: string | null;
}) {
  const kids = childrenOf.get(person.id) ?? [];
  const isCollapsed = collapsed.has(person.id);

  return (
    <div className="flex flex-col items-center">
      <OrgCard
        person={person}
        depth={0}
        isMe={person.id === meId}
        highlighted={matches?.has(person.id) || focusedId === person.id}
      />

      {kids.length > 0 && (
        <>
          <div className="flex flex-col items-center">
            <span className="h-3 w-px bg-periwinkle" aria-hidden />
            <CollapseButton collapsed={isCollapsed} name={person.full_name} onClick={() => onToggle(person.id)} />
            {!isCollapsed && <span className="h-5 w-px bg-periwinkle" aria-hidden />}
          </div>

          {!isCollapsed && (
            <div className="flex items-start justify-center">
              {kids.map((child, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === kids.length - 1;
                const isOnly = kids.length === 1;
                return (
                  <div key={child.id} className="relative flex flex-col items-center px-3 sm:px-4">
                    {!isOnly && (
                      <span
                        aria-hidden
                        className={`absolute top-0 h-px bg-periwinkle ${
                          isFirst ? "left-1/2 right-0" : isLast ? "left-0 right-1/2" : "inset-x-0"
                        }`}
                      />
                    )}
                    <span className="h-5 w-px bg-periwinkle" aria-hidden />
                    <BranchColumn
                      person={child}
                      depth={1}
                      childrenOf={childrenOf}
                      collapsed={collapsed}
                      onToggle={onToggle}
                      meId={meId}
                      matches={matches}
                      focusedId={focusedId}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Depth 1+ node with left-spined vertical stack for direct reports, keeping wide trees compact and clean. */
function BranchColumn({
  person,
  depth,
  childrenOf,
  collapsed,
  onToggle,
  meId,
  matches,
  focusedId,
}: {
  person: OrgPerson;
  depth: number;
  childrenOf: Map<string | null, OrgPerson[]>;
  collapsed: Set<string>;
  onToggle: (id: string) => void;
  meId: string;
  matches: Set<string> | null;
  focusedId: string | null;
}) {
  const kids = childrenOf.get(person.id) ?? [];
  const isCollapsed = collapsed.has(person.id);

  return (
    <div className="flex flex-col items-start">
      <OrgCard
        person={person}
        depth={depth}
        isMe={person.id === meId}
        highlighted={matches?.has(person.id) || focusedId === person.id}
      />

      {kids.length > 0 && (
        <div className="ml-4 flex flex-col items-start">
          <div className="flex flex-col items-center">
            <span className="h-2.5 w-px bg-periwinkle" aria-hidden />
            <CollapseButton collapsed={isCollapsed} name={person.full_name} onClick={() => onToggle(person.id)} />
          </div>

          {!isCollapsed && (
            <ul className="ml-2.5 flex flex-col gap-3 border-l border-periwinkle pt-3">
              {kids.map((child) => (
                <li key={child.id} className="relative flex items-start pl-4">
                  <span className="absolute left-0 top-10 h-px w-4 bg-periwinkle" aria-hidden />
                  <BranchColumn
                    person={child}
                    depth={depth + 1}
                    childrenOf={childrenOf}
                    collapsed={collapsed}
                    onToggle={onToggle}
                    meId={meId}
                    matches={matches}
                    focusedId={focusedId}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function CollapseButton({ collapsed, name, onClick }: { collapsed: boolean; name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={collapsed ? `Expand ${name}'s team` : `Collapse ${name}'s team`}
      className="z-10 flex size-5 items-center justify-center rounded-full bg-white text-navy shadow-xs ring-1 ring-periwinkle transition-colors hover:bg-navy hover:text-white"
    >
      {collapsed ? <Plus className="size-3" strokeWidth={2.4} /> : <Minus className="size-3" strokeWidth={2.4} />}
    </button>
  );
}

function OrgCard({
  person,
  depth,
  isMe,
  highlighted,
}: {
  person: OrgPerson;
  depth: number;
  isMe: boolean;
  highlighted?: boolean;
}) {
  const headerStyle = LEVEL_HEADER[Math.min(depth, LEVEL_HEADER.length - 1)];
  return (
    <Link
      id={`org-node-${person.id}`}
      href={`/people/${person.id}`}
      className={`group flex w-[232px] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
        highlighted
          ? "ring-2 ring-amber shadow-md"
          : isMe
            ? "ring-2 ring-navy"
            : "ring-periwinkle/85 hover:ring-navy"
      }`}
    >
      <div className="flex w-16 shrink-0 items-center justify-center bg-arctic/90 p-2 ring-r ring-lavender/60">
        <Avatar name={person.full_name} src={person.photo_url} size={46} bg="bg-lavender" presence={person.presence} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className={`px-3 py-1.5 text-center text-xs font-bold tracking-tight ${headerStyle}`}>
          <span className="block truncate">{person.designation ?? "Team member"}</span>
        </div>
        <div className="flex flex-1 flex-col justify-center px-3 py-2 text-center">
          <p className="truncate font-heading text-xs font-bold text-navy">
            {person.full_name}
            {isMe ? " (You)" : ""}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-graphite/70">
            {person.phone || person.department || "Venxr"}
          </p>
          <p className="truncate text-[11px] text-graphite/55">{person.email}</p>
        </div>
      </div>
    </Link>
  );
}
