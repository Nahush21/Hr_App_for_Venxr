import Link from "next/link";
import { Users } from "lucide-react";
import { PresenceLegend } from "@/components/presence";
import { Avatar } from "@/components/ui";
import { PRESENCE, PRESENCE_ORDER, type Presence, type PresenceMap } from "@/lib/presence";

export type TeamTodayPerson = { id: string; full_name: string; photo_url: string | null };

/** Company today page: who is in the office, working from home, on leave or not checked in today. */
export function TeamToday({
  title,
  people,
  presence,
  moreHref,
  moreLabel = "See all",
}: {
  title: string;
  people: TeamTodayPerson[];
  presence: PresenceMap;
  /** Optional link in the header, e.g. team attendance for managers and HR. */
  moreHref?: string;
  moreLabel?: string;
}) {
  const groups = Object.fromEntries(PRESENCE_ORDER.map((s) => [s, [] as TeamTodayPerson[]])) as Record<Presence, TeamTodayPerson[]>;
  for (const p of people) groups[presence[p.id] ?? "out"].push(p);

  return (
    <section aria-labelledby="team-today-heading" className="rounded-[1.75rem] bg-white p-5 shadow-venxr ring-1 ring-lavender/90">
      <div className="flex items-center justify-between gap-2">
        <h2 id="team-today-heading" className="flex items-center gap-2 text-base font-bold tracking-tight">
          <Users className="size-4 text-navy" strokeWidth={2} /> {title}
        </h2>
        {moreHref && (
          <Link href={moreHref} className="text-xs font-bold text-navy/70 hover:text-navy">
            {moreLabel}
          </Link>
        )}
      </div>

      {people.length === 0 ? (
        <p className="mt-3 text-sm text-graphite/60">Nobody to show here yet.</p>
      ) : (
        <>
          <ul className="mt-3 grid grid-cols-4 gap-2 text-center">
            {PRESENCE_ORDER.map((s) => (
              <li key={s} className="rounded-2xl bg-arctic/80 px-1 py-2 ring-1 ring-lavender/70">
                <span className="block font-heading text-lg font-bold tabular-nums text-navy">{groups[s].length}</span>
                <span className="mt-0.5 flex items-center justify-center gap-1 text-[10px] font-semibold leading-tight text-graphite/70">
                  <span aria-hidden className={`inline-block size-2 shrink-0 rounded-full ${PRESENCE[s].dot}`} />
                  {PRESENCE[s].label}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-col gap-3">
            {PRESENCE_ORDER.filter((s) => groups[s].length > 0).map((s) => (
              <div key={s}>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-navy/55">
                  {PRESENCE[s].label} · {groups[s].length}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {groups[s].map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/people/${p.id}`}
                        className="flex items-center gap-1.5 rounded-full bg-arctic py-1 pl-1 pr-2.5 ring-1 ring-lavender transition-colors hover:ring-periwinkle"
                      >
                        <Avatar name={p.full_name} src={p.photo_url} size={24} presence={s} />
                        <span className="text-xs font-medium text-graphite">{p.full_name.split(" ")[0]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}

      <PresenceLegend className="mt-4 border-t border-lavender/70 pt-3" />
    </section>
  );
}
